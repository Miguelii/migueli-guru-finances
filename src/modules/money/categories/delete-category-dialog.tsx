'use client'

import { Loader2Icon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { trpcClient } from '@/lib/trpc'
import { buildDeleteMessage } from '@/modules/money/categories/categories.helpers'
import type { CategoryWithUsage } from '@/types/Money'

type Props = {
    open: boolean
    onOpenChange: (open: boolean) => void
    category: CategoryWithUsage | null
}

export function DeleteCategoryDialog({ open, onOpenChange, category }: Props) {
    const router = useRouter()
    const message = category ? buildDeleteMessage(category) : null

    const deleteCategory = trpcClient.money.deleteCategory.useMutation({
        onSuccess: () => {
            toast.success('Category deleted successfully!')
            onOpenChange(false)
            router.refresh()
        },
        onError: (error) => toast.error(`An error occurred: ${error.message}`),
    })

    function onConfirm() {
        if (category) deleteCategory.mutate({ id: category.id })
    }

    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        {message?.blocked ? 'Category in use' : 'Delete category?'}
                    </AlertDialogTitle>
                    <AlertDialogDescription>{message?.text}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={deleteCategory.isPending}>
                        {message?.blocked ? 'Close' : 'Cancel'}
                    </AlertDialogCancel>
                    {!message?.blocked && (
                        <AlertDialogAction
                            variant="destructive"
                            onClick={onConfirm}
                            disabled={deleteCategory.isPending}
                            className="cursor-pointer"
                        >
                            {deleteCategory.isPending ? (
                                <Loader2Icon className="size-4 animate-spin" />
                            ) : (
                                'Delete'
                            )}
                        </AlertDialogAction>
                    )}
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )
}
