'use client';

import {useActionState} from 'react';
import {Minus, Plus} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {adjustQuantity} from './actions';

const buttonClassName = 'h-9 w-9 rounded-full transition-all duration-200 hover:bg-background';

export function QuantityForm({lineId, quantity}: { lineId: string; quantity: number }) {
    const [state, formAction, isPending] = useActionState(adjustQuantity.bind(null, lineId), {});

    return (
        <div className="flex flex-col gap-1">
            <form action={formAction} className="flex items-center gap-1 border rounded-full bg-muted/50">
                <Button
                    type="submit"
                    name="quantity"
                    value={quantity - 1}
                    variant="ghost"
                    size="icon"
                    className={buttonClassName}
                    disabled={isPending || quantity <= 1}
                >
                    <Minus className="h-4 w-4"/>
                </Button>
                <span className="w-10 text-center font-semibold tabular-nums transition-all duration-200">{quantity}</span>
                <Button
                    type="submit"
                    name="quantity"
                    value={quantity + 1}
                    variant="ghost"
                    size="icon"
                    className={buttonClassName}
                    disabled={isPending}
                >
                    <Plus className="h-4 w-4"/>
                </Button>
            </form>
            {state.error && <p role="alert" className="text-xs text-destructive">{state.error}</p>}
        </div>
    );
}
