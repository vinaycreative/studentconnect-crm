import type { z } from "zod"
import type { expenseInputSchema, expenseReportSchema, expenseSchema, voidExpenseSchema } from "./expenses-schema"
export type Expense = z.infer<typeof expenseSchema>; export type ExpenseInput = z.infer<typeof expenseInputSchema>; export type VoidExpenseInput = z.infer<typeof voidExpenseSchema>; export type ExpenseReport = z.infer<typeof expenseReportSchema>; export type ExpenseListResult = { data: { expenses: Expense[] }; pagination: { total: number; limit: number; offset: number } }
