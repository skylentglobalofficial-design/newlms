-- Only replace the general catalogue constraint. The tuition_slot check remains in force.
ALTER TABLE "programmes"
  DROP CONSTRAINT "programmes_fee_inr_check",
  ADD CONSTRAINT "programmes_fee_inr_check" CHECK ("fee_inr" BETWEEN 0 AND 500000);
