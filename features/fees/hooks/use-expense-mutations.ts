"use client"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useInstitute } from "@/features/institutes"
import { createExpense, voidExpense } from "../expenses-api"
import { expenseQueryKeys } from "../expenses-keys"
import type { ExpenseInput, VoidExpenseInput } from "../expenses-types"
export function useCreateExpense() { const client = useQueryClient(); const { instituteId } = useInstitute(); return useMutation({ mutationFn: (input: ExpenseInput) => instituteId ? createExpense(instituteId, input) : Promise.reject(new Error("Institute context is missing")), onSuccess: () => { void client.invalidateQueries({ queryKey: expenseQueryKeys.root(instituteId) }) } }) }
export function useVoidExpense() { const client = useQueryClient(); const { instituteId } = useInstitute(); return useMutation({ mutationFn: ({ expenseId, input }: { expenseId: string; input: VoidExpenseInput }) => instituteId ? voidExpense(instituteId, expenseId, input) : Promise.reject(new Error("Institute context is missing")), onSuccess: () => { void client.invalidateQueries({ queryKey: expenseQueryKeys.root(instituteId) }) } }) }
