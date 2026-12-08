import { zodResolver } from "@hookform/resolvers/zod";
import { CreditCard, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useTopup } from "../../hooks/useTopup";
import { getErrorMessage } from "../../utils/formatters";

/** Validates the same positive, two-decimal monetary value expected by the API DTO. */
const topupSchema = z.object({
  amount: z
    .string()
    .regex(
      /^(?!0+(?:\.0{1,2})?$)\d+(?:\.\d{1,2})?$/,
      "Enter a positive amount with up to two decimals.",
    ),
});
/** Shape of top-up form data after Zod validation. */
type TopupValues = z.infer<typeof topupSchema>;
/** Collects, confirms, and submits a balance top-up without navigating away. */
export function TopupForm({ meterId }: { meterId: string }) {
  const [notice, setNotice] = useState<string | null>(null);
  const topup = useTopup(meterId);
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<TopupValues>({
    resolver: zodResolver(topupSchema),
    defaultValues: { amount: "" },
  });
  /** Confirms intent before sending the user-entered amount to the API. */
  const submitTopup = async (values: TopupValues) => {
    if (!window.confirm(`Add TZS ${values.amount} to this meter?`)) return;
    setNotice(null);
    try {
      const result = await topup.mutateAsync(values.amount);
      setNotice(
        `Top-up successful. New balance: TZS ${Number(result.newBalance).toLocaleString("en-TZ")}.`,
      );
      reset();
    } catch (error) {
      setNotice(getErrorMessage(error));
    }
  };
  return (
    <section className="card topup-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Payment</p>
          <h2>Add a top-up</h2>
        </div>
        <CreditCard size={22} />
      </div>
      <form onSubmit={handleSubmit(submitTopup)}>
        <label htmlFor="topup-amount">Amount (TZS)</label>
        <div className="input-with-prefix">
          <span>TZS</span>
          <input
            id="topup-amount"
            inputMode="decimal"
            placeholder="e.g. 20,000"
            autoComplete="off"
            {...register("amount")}
          />
        </div>
        {errors.amount ? (
          <p className="field-error">{errors.amount.message}</p>
        ) : null}
        <button
          className="button button--primary full-width"
          disabled={topup.isPending}
          type="submit"
        >
          {topup.isPending ? (
            <>
              <LoaderCircle className="spin" size={16} />
              Processing…
            </>
          ) : (
            "Confirm top-up"
          )}
        </button>
        {notice ? (
          <p
            className={topup.isError ? "notice notice--error" : "notice"}
            role="status"
          >
            {notice}
          </p>
        ) : null}
      </form>
    </section>
  );
}
