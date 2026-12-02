
import type { Metadata } from "next";
import { Suspense } from "react";

import TransactionAnalyzer from "../../components/transaction-analyzer";

export const metadata: Metadata = {
    title: "Solana Transaction Analyzer | CUWatch",
    description:
        "Analyze Solana transactions, visualize CPI execution trees, and explore program-level compute consumption.",
};

export default function TransactionPage() {
    return (
        <Suspense
            fallback={
                <main className="flex min-h-screen items-center justify-center bg-[#09090b] text-zinc-100">
                    <div className="text-center">
                        <div className="mx-auto mb-5 h-8 w-8 animate-spin rounded-full border-2 border-zinc-700 border-t-violet-400" />

                        <p className="font-mono text-sm text-zinc-400">
                            Loading transaction analyzer...
                        </p>
                    </div>
                </main>
            }
        >
            <TransactionAnalyzer />
        </Suspense>
    );
}
