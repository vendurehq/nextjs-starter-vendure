import assert from 'node:assert/strict';
import {readdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import {buildSchema, Kind, parse, validate, visit} from 'graphql';
import ts from 'typescript';

const root = path.join(import.meta.dirname, '..', '..');

async function findOperationSources() {
    const sources = [];
    for (const entry of await readdir(path.join(root, 'src'), {withFileTypes: true, recursive: true})) {
        if (!entry.isFile() || !/\.tsx?$/.test(entry.name)) continue;
        const file = path.join(entry.parentPath, entry.name);
        const source = ts.createSourceFile(file, await readFile(file, 'utf8'), ts.ScriptTarget.Latest, true);

        (function walk(node) {
            if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'graphql') {
                const [document] = node.arguments;
                const name = path.relative(root, file);
                assert.ok(document && ts.isNoSubstitutionTemplateLiteral(document), `${name}: graphql() needs a plain template literal`);
                sources.push({name, document: parse(document.text)});
            }
            ts.forEachChild(node, walk);
        })(source);
    }
    return sources;
}

/** The document's definitions, plus every fragment they spread, directly or indirectly. */
function withFragments(document, fragments) {
    const definitions = [...document.definitions];
    const included = new Set();
    for (const definition of definitions) {
        visit(definition, {
            FragmentSpread({name}) {
                const fragment = fragments.get(name.value);
                if (fragment && !included.has(name.value)) {
                    included.add(name.value);
                    definitions.push(fragment);
                }
            },
        });
    }
    return {kind: Kind.DOCUMENT, definitions};
}

test('every GraphQL operation is valid against the Shop API schema', async () => {
    const schema = buildSchema(await readFile(path.join(root, 'schemas', 'shop-api.graphql'), 'utf8'));
    const sources = await findOperationSources();
    const fragments = new Map(sources
        .flatMap(({document}) => document.definitions)
        .filter(definition => definition.kind === Kind.FRAGMENT_DEFINITION)
        .map(definition => [definition.name.value, definition]));

    let operations = 0;
    const errors = [];
    for (const {name, document} of sources) {
        // Fragments are validated as part of the operations that spread them
        if (!document.definitions.some(definition => definition.kind === Kind.OPERATION_DEFINITION)) continue;
        operations++;
        for (const error of validate(schema, withFragments(document, fragments))) {
            errors.push(`${name}: ${error.message}`);
        }
    }

    assert.ok(operations > 0, 'no operations found');
    assert.deepEqual(errors, []);
});
