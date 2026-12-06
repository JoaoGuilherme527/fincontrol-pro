-- Contas: saídas do tipo "conta" (luz, internet, boleto…) com vencimento e pagamento.
--   paid null  → saída comum (não é conta, nunca fica vencida)
--   paid false → conta a pagar; `date` é o vencimento (fica "Vencida" depois dele)
--   paid true  → conta paga; `paid_at` é o dia em que foi paga
-- Linhas antigas ficam null: continuam saídas comuns, nada muda nos totais.
alter table public.transactions
  add column if not exists paid boolean,
  add column if not exists paid_at date;
