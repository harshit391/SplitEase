"use client";

import { useEffect, useState, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Save, Receipt, Percent, IndianRupee, X, FileText, Zap, Plus } from "lucide-react";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ExpenseGroup, ExpenseGroupUpdate } from "@/types";
import {
  parseExpenseTemplate,
  type ParsedTemplate,
} from "@/services/template-parser";

const editExpenseGroupSchema = z.object({
  name: z
    .string()
    .min(1, "Expense group name is required")
    .max(100, "Name is too long"),
  taxPercent: z.number().min(0).max(100).optional(),
  taxValue: z.number().min(0).optional(),
  discountPercent: z.number().min(0).max(100).optional(),
  discountValue: z.number().min(0).optional(),
});

type FormData = z.infer<typeof editExpenseGroupSchema>;

interface EditExpenseGroupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expenseGroup: ExpenseGroup;
  friends?: string[];
  defaultPayer?: string | null;
  onSubmit: (data: ExpenseGroupUpdate) => void;
  onQuickEditSubmit?: (data: ParsedTemplate, templateText: string) => void;
}

export function EditExpenseGroupDialog({
  open,
  onOpenChange,
  expenseGroup,
  friends = [],
  defaultPayer,
  onSubmit,
  onQuickEditSubmit,
}: EditExpenseGroupDialogProps) {
  const currentTaxMode = expenseGroup.taxMode || "percentage";
  const currentDiscountMode = expenseGroup.discountMode || "percentage";

  const [taxMode, setTaxMode] = useState<"percentage" | "value">(currentTaxMode);
  const [discountMode, setDiscountMode] = useState<"percentage" | "value">(currentDiscountMode);
  const [taxDiscountLevel, setTaxDiscountLevel] = useState<"group" | "item">(
    expenseGroup.taxDiscountLevel || "group"
  );
  const [tags, setTags] = useState<string[]>(expenseGroup.tags || []);
  const [tagInput, setTagInput] = useState("");
  const [activeTab, setActiveTab] = useState<"form" | "quick">("form");
  const [templateText, setTemplateText] = useState(expenseGroup.templateText || "");
  const [quickSubmitErrors, setQuickSubmitErrors] = useState<{ line: number; message: string }[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
  } = useForm<FormData>({
    resolver: zodResolver(editExpenseGroupSchema),
    defaultValues: {
      name: expenseGroup.name,
      taxPercent: expenseGroup.taxPercent || 0,
      taxValue: expenseGroup.taxValue || 0,
      discountPercent: expenseGroup.discountPercent || 0,
      discountValue: expenseGroup.discountValue || 0,
    },
  });

  useEffect(() => {
    if (open) {
      const tMode = expenseGroup.taxMode || "percentage";
      const dMode = expenseGroup.discountMode || "percentage";
      setTaxMode(tMode);
      setDiscountMode(dMode);
      setTaxDiscountLevel(expenseGroup.taxDiscountLevel || "group");
      setTags(expenseGroup.tags || []);
      setTagInput("");
      setActiveTab("form");
      setTemplateText(expenseGroup.templateText || "");
      setQuickSubmitErrors([]);
      setSubmitting(false);
      reset({
        name: expenseGroup.name,
        taxPercent: expenseGroup.taxPercent || 0,
        taxValue: expenseGroup.taxValue || 0,
        discountPercent: expenseGroup.discountPercent || 0,
        discountValue: expenseGroup.discountValue || 0,
      });
    }
  }, [open, expenseGroup, reset]);

  const addTag = (value: string) => {
    const trimmed = value.trim();
    if (trimmed && !tags.includes(trimmed)) {
      setTags([...tags, trimmed]);
    }
    setTagInput("");
  };

  const removeTag = (tag: string) => {
    setTags(tags.filter((t) => t !== tag));
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(tagInput);
    }
  };

  const handleFormSubmit = (data: FormData) => {
    const updates: ExpenseGroupUpdate = { name: data.name, taxDiscountLevel, tags };

    if (taxMode === "percentage") {
      updates.taxPercent = data.taxPercent ?? 0;
      updates.taxMode = "percentage";
      updates.taxValue = 0;
    } else {
      updates.taxValue = data.taxValue ?? 0;
      updates.taxMode = "value";
      updates.taxPercent = 0;
    }

    if (discountMode === "percentage") {
      updates.discountPercent = data.discountPercent ?? 0;
      updates.discountMode = "percentage";
      updates.discountValue = 0;
    } else {
      updates.discountValue = data.discountValue ?? 0;
      updates.discountMode = "value";
      updates.discountPercent = 0;
    }

    setSubmitting(true);
    onSubmit(updates);
  };

  const parseResult = useMemo(() => {
    if (!templateText.trim()) return null;
    return parseExpenseTemplate(templateText, friends, defaultPayer || undefined);
  }, [templateText, friends, defaultPayer]);

  const handleQuickSubmit = () => {
    if (!templateText.trim()) {
      setQuickSubmitErrors([{ line: 1, message: "Template is empty" }]);
      return;
    }
    const result = parseExpenseTemplate(templateText, friends, defaultPayer || undefined);
    if (!result.success) {
      setQuickSubmitErrors(result.errors);
      return;
    }
    setSubmitting(true);
    setQuickSubmitErrors([]);
    onQuickEditSubmit?.(result.data, templateText);
  };

  const showQuickTab = friends.length > 0 && !!onQuickEditSubmit;

  const hasErrors = errors.name || errors.taxPercent || errors.taxValue || errors.discountPercent || errors.discountValue;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="w-12 h-12 rounded-xl gradient-primary flex items-center justify-center mb-4 glow-primary">
            <Receipt className="w-6 h-6 text-white" />
          </div>
          <DialogTitle>Edit Expense Group</DialogTitle>
          <DialogDescription>
            Update expense group name, tax, and discount
          </DialogDescription>
        </DialogHeader>

        {/* Tab toggle */}
        {showQuickTab && (
          <div className="flex rounded-xl overflow-hidden border border-white/10 bg-white/[0.02]">
            <button
              type="button"
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                activeTab === "form"
                  ? "bg-primary text-white"
                  : "bg-transparent text-muted-foreground hover:text-foreground"
              }`}
              onClick={() => setActiveTab("form")}
            >
              <FileText className="w-4 h-4" />
              Form
            </button>
            <button
              type="button"
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                activeTab === "quick"
                  ? "bg-primary text-white"
                  : "bg-transparent text-muted-foreground hover:text-foreground"
              }`}
              onClick={() => setActiveTab("quick")}
            >
              <Zap className="w-4 h-4" />
              Quick Entry
            </button>
          </div>
        )}

        {/* Quick Entry tab */}
        {activeTab === "quick" && (
          <div className="space-y-4">
            {quickSubmitErrors.length > 0 && (
              <div className="px-4 py-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-sm space-y-1">
                {quickSubmitErrors.map((err, i) => (
                  <div key={i}>
                    <span className="font-medium">Line {err.line}:</span>{" "}
                    {err.message}
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="editQuickTemplate">Template</Label>
              <textarea
                id="editQuickTemplate"
                value={templateText}
                onChange={(e) => {
                  setTemplateText(e.target.value);
                  setQuickSubmitErrors([]);
                }}
                placeholder={`${expenseGroup.name}\npaid by <default payer>\namount for friends on itemName`}
                rows={8}
                className="w-full min-w-0 rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-foreground transition-all duration-200 outline-none placeholder:text-muted-foreground hover:border-white/20 hover:bg-white/[0.07] focus:border-primary/50 focus:bg-white/[0.07] focus:ring-2 focus:ring-primary/20 resize-none font-mono"
              />
              <p className="text-xs text-muted-foreground">
                Line 1: Group name. Optional next lines: paid by &lt;default payer&gt;, date is DD/MM/YYYY.
                Items: amount for friends on itemName [at DD/MM]. Submitting replaces all existing items.
              </p>
            </div>

            {/* Live preview */}
            {parseResult && parseResult.success && (
              <div className="px-4 py-3 rounded-xl bg-primary/5 border border-primary/20 text-sm space-y-1">
                <div className="font-medium text-foreground">
                  {parseResult.data.groupName}
                </div>
                <div className="text-muted-foreground">
                  {parseResult.data.items.length} item
                  {parseResult.data.items.length !== 1 ? "s" : ""}
                  {parseResult.data.tax && (
                    <span>
                      {" "}&middot; Tax:{" "}
                      {parseResult.data.tax.mode === "percentage"
                        ? `${parseResult.data.tax.percent}%`
                        : `₹${parseResult.data.tax.value}`}
                    </span>
                  )}
                  {parseResult.data.discount && (
                    <span>
                      {" "}&middot; Discount:{" "}
                      {parseResult.data.discount.mode === "percentage"
                        ? `${parseResult.data.discount.percent}%`
                        : `₹${parseResult.data.discount.value}`}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Live parse errors */}
            {parseResult && !parseResult.success && quickSubmitErrors.length === 0 && (
              <div className="px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-sm space-y-1">
                {parseResult.errors.map((err, i) => (
                  <div key={i}>
                    <span className="font-medium">Line {err.line}:</span>{" "}
                    {err.message}
                  </div>
                ))}
              </div>
            )}

            {!templateText.trim() && !expenseGroup.templateText && (
              <div className="px-4 py-3 rounded-xl bg-primary/5 border border-primary/10 text-sm text-muted-foreground">
                No saved template. Write a new template to replace all items in this group.
              </div>
            )}

            <Button
              type="button"
              className="w-full"
              variant="glow"
              onClick={handleQuickSubmit}
              disabled={!templateText.trim() || submitting}
            >
              <Plus className="w-5 h-5" />
              Replace Items from Template
            </Button>
          </div>
        )}

        {/* Form tab */}
        {activeTab === "form" && <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
          {hasErrors && (
            <div className="px-4 py-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-sm">
              {errors.name?.message ||
                errors.taxPercent?.message ||
                errors.taxValue?.message ||
                errors.discountPercent?.message ||
                errors.discountValue?.message}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="editExpenseGroupName">Name</Label>
            <Input
              id="editExpenseGroupName"
              {...register("name")}
              placeholder="Expense group name"
            />
          </div>

          {/* Tags */}
          <div className="space-y-2">
            <Label>Tags</Label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full bg-primary/15 text-primary font-medium"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => removeTag(tag)}
                    className="hover:bg-primary/30 rounded-full p-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <Input
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleTagKeyDown}
              onBlur={() => { if (tagInput.trim()) addTag(tagInput); }}
              placeholder="Type a tag and press Enter"
            />
          </div>

          {/* Tax & Discount Level Toggle */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Tax & Discount Level</Label>
              <div className="flex rounded-lg overflow-hidden border border-primary/30">
                <button
                  type="button"
                  className={`px-3 py-1 text-xs font-medium transition-colors ${
                    taxDiscountLevel === "group"
                      ? "bg-primary text-white"
                      : "bg-transparent text-primary hover:bg-primary/20"
                  }`}
                  onClick={() => setTaxDiscountLevel("group")}
                >
                  Group
                </button>
                <button
                  type="button"
                  className={`px-3 py-1 text-xs font-medium transition-colors ${
                    taxDiscountLevel === "item"
                      ? "bg-primary text-white"
                      : "bg-transparent text-primary hover:bg-primary/20"
                  }`}
                  onClick={() => setTaxDiscountLevel("item")}
                >
                  Per Item
                </button>
              </div>
            </div>
          </div>

          {taxDiscountLevel === "group" ? (
            <>
              {/* Tax Section */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Tax</Label>
                  <div className="flex rounded-lg overflow-hidden border border-amber-500/30">
                    <button
                      type="button"
                      className={`px-2.5 py-1 text-xs font-medium transition-colors ${
                        taxMode === "percentage"
                          ? "bg-amber-500 text-white"
                          : "bg-transparent text-amber-400 hover:bg-amber-500/20"
                      }`}
                      onClick={() => setTaxMode("percentage")}
                    >
                      <Percent className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      className={`px-2.5 py-1 text-xs font-medium transition-colors ${
                        taxMode === "value"
                          ? "bg-amber-500 text-white"
                          : "bg-transparent text-amber-400 hover:bg-amber-500/20"
                      }`}
                      onClick={() => setTaxMode("value")}
                    >
                      <IndianRupee className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                {taxMode === "percentage" ? (
                  <Input
                    type="number"
                    {...register("taxPercent", { valueAsNumber: true })}
                    placeholder="Tax percentage"
                    min="0"
                    max="100"
                    step="0.1"
                  />
                ) : (
                  <Input
                    type="number"
                    {...register("taxValue", { valueAsNumber: true })}
                    placeholder="Tax amount (₹)"
                    min="0"
                    step="0.01"
                  />
                )}
              </div>

              {/* Discount Section */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Discount</Label>
                  <div className="flex rounded-lg overflow-hidden border border-emerald-500/30">
                    <button
                      type="button"
                      className={`px-2.5 py-1 text-xs font-medium transition-colors ${
                        discountMode === "percentage"
                          ? "bg-emerald-500 text-white"
                          : "bg-transparent text-emerald-400 hover:bg-emerald-500/20"
                      }`}
                      onClick={() => setDiscountMode("percentage")}
                    >
                      <Percent className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      className={`px-2.5 py-1 text-xs font-medium transition-colors ${
                        discountMode === "value"
                          ? "bg-emerald-500 text-white"
                          : "bg-transparent text-emerald-400 hover:bg-emerald-500/20"
                      }`}
                      onClick={() => setDiscountMode("value")}
                    >
                      <IndianRupee className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                {discountMode === "percentage" ? (
                  <Input
                    type="number"
                    {...register("discountPercent", { valueAsNumber: true })}
                    placeholder="Discount percentage"
                    min="0"
                    max="100"
                    step="0.1"
                  />
                ) : (
                  <Input
                    type="number"
                    {...register("discountValue", { valueAsNumber: true })}
                    placeholder="Discount amount (₹)"
                    min="0"
                    step="0.01"
                  />
                )}
              </div>
            </>
          ) : (
            <div className="px-4 py-3 rounded-xl bg-primary/5 border border-primary/10 text-sm text-muted-foreground">
              Tax and discount are set on each item individually. Edit items to configure their tax and discount.
            </div>
          )}

          <Button type="submit" className="w-full" variant="glow" disabled={submitting}>
            <Save className="w-5 h-5" />
            Save Changes
          </Button>
        </form>}
      </DialogContent>
    </Dialog>
  );
}
