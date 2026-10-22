"use client";

import { useState } from "react";
import {
  ArrowRight,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  TrendingDown,
  TrendingUp,
  Info,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SettlementResult } from "@/types";
import { formatSettlementsForWhatsApp, copyToClipboard } from "@/services";
import { formatCurrency } from "@/utils";

interface SettlementsListProps {
  tripName: string;
  settlementResult: SettlementResult;
  shareUrl?: string;
}

export function SettlementsList({
  tripName,
  settlementResult,
  shareUrl,
}: SettlementsListProps) {
  const [copied, setCopied] = useState(false);
  const [showSteps, setShowSteps] = useState(false);

  const { balances, nets, settlements, steps } = settlementResult;

  const handleCopy = async () => {
    const link = shareUrl ? `\n\n${shareUrl}` : "";
    const text = `*Settlements (${tripName})*\n\n${formatSettlementsForWhatsApp(settlements)}${link}`;
    const success = await copyToClipboard(text);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // Separate debtors and creditors for display
  const sortedPeople = Object.entries(nets).sort((a, b) => a[1] - b[1]);
  const hasTransactions = settlements.length > 0;

  if (!hasTransactions && Object.keys(balances).length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-6 h-full">
      {/* Section 1: Net Balance Table */}
      <div className="rounded-[28px] bg-card [border:1.5px_solid_#c4c4c8] dark:[border:1.5px_solid_rgba(255,255,255,0.1)] p-4 sm:p-6 flex-1 flex flex-col">
        <h2 className="text-lg font-extrabold text-foreground mb-4 sm:mb-6 flex items-center gap-3 tracking-tight">
          <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-[#FF9500]/15 ring-1 ring-orange-200 dark:ring-[#FF9500]/30 flex items-center justify-center">
            <Info className="w-5 h-5 text-orange-600 dark:text-[#FF9F0A]" />
          </div>
          Net Balance
        </h2>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border bg-secondary/50 dark:bg-white/[0.02]">
                <th className="text-left py-3 px-2 sm:px-4 text-xs font-medium text-muted-foreground uppercase tracking-wider whitespace-nowrap">
                  Person
                </th>
                <th className="text-right py-3 px-2 sm:px-4 text-xs font-medium text-muted-foreground uppercase tracking-wider whitespace-nowrap">
                  Paid
                </th>
                <th className="text-right py-3 px-2 sm:px-4 text-xs font-medium text-muted-foreground uppercase tracking-wider whitespace-nowrap">
                  Should Pay
                </th>
                <th className="text-right py-3 px-2 sm:px-4 text-xs font-medium text-muted-foreground uppercase tracking-wider whitespace-nowrap">
                  Net
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedPeople.map(([person, net]) => {
                const balance = balances[person];
                const isDebtor = net < -0.01;
                const isCreditor = net > 0.01;

                return (
                  <tr
                    key={person}
                    className="border-b border-border last:border-0 hover:bg-secondary/50 dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3 px-2 sm:px-4">
                      <div className="flex items-center gap-2 sm:gap-3">
                        <span
                          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs sm:text-sm font-semibold shrink-0 ${
                            isDebtor
                              ? "bg-red-500/10 text-red-400 border border-red-500/30"
                              : isCreditor
                                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                                : "bg-white/5 text-muted-foreground border border-white/10"
                          }`}
                        >
                          {person.charAt(0).toUpperCase()}
                        </span>
                        <span className="font-medium text-foreground text-sm sm:text-base">
                          {person}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-2 sm:px-4 text-right font-mono text-foreground text-sm sm:text-base">
                      {formatCurrency(balance?.paid || 0)}
                    </td>
                    <td className="py-3 px-2 sm:px-4 text-right font-mono text-foreground text-sm sm:text-base">
                      {formatCurrency(balance?.owes || 0)}
                    </td>
                    <td className="py-3 px-2 sm:px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {isDebtor && (
                          <TrendingDown className="w-4 h-4 text-red-400" />
                        )}
                        {isCreditor && (
                          <TrendingUp className="w-4 h-4 text-emerald-400" />
                        )}
                        <span
                          className={`font-mono font-semibold ${
                            isDebtor
                              ? "text-red-400"
                              : isCreditor
                                ? "text-emerald-400"
                                : "text-muted-foreground"
                          }`}
                        >
                          {isDebtor ? "-" : isCreditor ? "+" : ""}
                          {formatCurrency(Math.abs(net))}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-4 p-3 rounded-xl bg-secondary/50 dark:bg-white/[0.02] border border-border text-sm text-muted-foreground">
          <span className="text-red-400 font-medium">Negative</span> = owes
          money |{" "}
          <span className="text-emerald-400 font-medium">Positive</span> =
          should receive money
        </div>
      </div>

      {/* Section 2: Final Settlements */}
      {hasTransactions && (
        <div className="rounded-[28px] bg-card [border:1.5px_solid_#c4c4c8] dark:[border:1.5px_solid_rgba(255,255,255,0.1)] p-4 sm:p-6 flex-1 flex flex-col">
          <div className="flex items-center justify-between mb-4 sm:mb-6">
            <h2 className="text-lg font-extrabold text-foreground flex items-center gap-3 tracking-tight">
              <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-[#BF5AF2]/15 ring-1 ring-purple-200 dark:ring-[#BF5AF2]/30 flex items-center justify-center">
                <Wallet className="w-5 h-5 text-purple-600 dark:text-[#BF5AF2]" />
              </div>
              Settlements
            </h2>
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopy}
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-primary" />
                  <span className="hidden sm:inline">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span className="hidden sm:inline">Copy for WhatsApp</span>
                </>
              )}
            </Button>
          </div>

          <div className="space-y-3">
            {settlements.map((s, i) => (
              <div
                key={i}
                className="flex items-center gap-1.5 sm:gap-4 rounded-2xl bg-secondary/50 dark:bg-white/[0.02] ring-1 ring-border p-2.5 sm:p-4 hover:ring-primary/30 transition-colors"
              >
                <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                  <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-red-500/10 flex items-center justify-center text-xs sm:text-sm font-semibold text-red-400 border border-red-500/30 shrink-0">
                    {s.from.charAt(0).toUpperCase()}
                  </span>
                  <span className="text-foreground font-medium text-sm sm:text-base truncate">{s.from}</span>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                  <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground hidden sm:block" />
                  <div className="px-2.5 py-1.5 sm:px-4 sm:py-2 rounded-lg bg-primary">
                    <span className="text-white font-bold text-xs sm:text-base">
                      {formatCurrency(s.amount)}
                    </span>
                  </div>
                  <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground" />
                </div>

                <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 justify-end">
                  <span className="text-foreground font-medium text-sm sm:text-base truncate">{s.to}</span>
                  <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-emerald-500/10 flex items-center justify-center text-xs sm:text-sm font-semibold text-emerald-400 border border-emerald-500/30 shrink-0">
                    {s.to.charAt(0).toUpperCase()}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Section 3: Calculation Steps (Expandable) */}
          {steps.length > 0 && (
            <div className="mt-6 pt-6 border-t border-border">
              <Button
                variant="ghost"
                onClick={() => setShowSteps(!showSteps)}
                className="w-full justify-between text-muted-foreground hover:text-foreground hover:bg-white/5"
              >
                <span className="flex items-center gap-2">
                  <Info className="w-4 h-4" />
                  How were these settlements calculated?
                </span>
                {showSteps ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </Button>

              {showSteps && (
                <div className="mt-4 space-y-4">
                  {steps.map((step, index) => {
                    const isLastStep = index === steps.length - 1;

                    return (
                      <div
                        key={step.stepNumber}
                        className="rounded-xl bg-secondary/50 dark:bg-white/[0.02] border border-border p-4"
                      >
                        <div className="flex items-center gap-2 mb-3">
                          <span className="w-6 h-6 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-xs font-bold text-primary">
                            {step.stepNumber}
                          </span>
                          <span className="text-sm font-semibold text-foreground">
                            Step {step.stepNumber}
                          </span>
                        </div>

                        <div className="text-sm text-muted-foreground mb-3 space-y-1">
                          <p>
                            Largest debtor:{" "}
                            <span className="text-red-400 font-medium">
                              {step.debtor}
                            </span>{" "}
                            (owes {formatCurrency(step.debtorAmount)})
                          </p>
                          <p>
                            Largest creditor:{" "}
                            <span className="text-emerald-400 font-medium">
                              {step.creditor}
                            </span>{" "}
                            (should receive{" "}
                            {formatCurrency(step.creditorAmount)})
                          </p>
                        </div>

                        <div className="rounded-lg bg-primary/5 border border-primary/20 p-3 mb-3">
                          <span className="text-foreground">
                            <span className="font-medium">{step.debtor}</span>{" "}
                            pays{" "}
                            <span className="font-medium">{step.creditor}</span>{" "}
                            ={" "}
                            <span className="text-primary font-bold">
                              {formatCurrency(step.settlementAmount)}
                            </span>
                          </span>
                        </div>

                        <div className="text-xs text-muted-foreground">
                          <p className="mb-2 font-medium">
                            Balances after this step:
                          </p>
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                            {Object.entries(step.balancesAfter)
                              .sort((a, b) => a[1] - b[1])
                              .map(([person, balance]) => (
                                <div
                                  key={person}
                                  className="flex items-center justify-between rounded-lg bg-card border border-border px-2 py-1"
                                >
                                  <span>{person}</span>
                                  <span
                                    className={`font-mono ${
                                      Math.abs(balance) < 0.01
                                        ? "text-muted-foreground"
                                        : balance < 0
                                          ? "text-red-400"
                                          : "text-emerald-400"
                                    }`}
                                  >
                                    {Math.abs(balance) < 0.01
                                      ? "0"
                                      : balance < 0
                                        ? `-${formatCurrency(Math.abs(balance))}`
                                        : `+${formatCurrency(balance)}`}
                                  </span>
                                </div>
                              ))}
                          </div>
                        </div>

                        {isLastStep && (
                          <div className="mt-3 p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-center">
                            <span className="text-emerald-400 text-sm font-medium">
                              All balances settled!
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
