# V-Fest coupon: guide for store staff

## Before the customer enters
- The contest is for a **new vivo Y11 or Y21** bought **at this store** during the contest.
- The customer enters on their own phone at **fangscontest.com**: name, mobile, email, the **IMEI** and the **invoice number**.
- After the form they answer **one question** about their phone. A correct answer qualifies for a coupon; a wrong answer ends
  the entry (one attempt per phone).
- If they see **"This IMEI is not eligible"**, check the IMEI against the box/invoice. If it is correct, note the IMEI and the
  invoice number and tell your area team: the phone may be missing from the contest list.

## When the customer wins
- The phone shows the coupon: **amount, coupon code (XXXX-XXXX), store name, valid until**.
- The coupon is valid for **24 hours from the moment it was won** (someone who wins at 9 pm has until 9 pm the next day),
  and only **at this store**, for **mobile accessories only**, in **one bill**. No cash, no balance back.

## Redeeming at the counter
1. The customer opens the coupon on **their own phone** and taps **Redeem at store**, then **Yes, redeem**, at the counter.
2. The phone turns into a full **green REDEEMED** screen.
3. **Check, on the live screen, before giving the accessories:**
   - the **store name** is **this store**;
   - the **amount** matches;
   - the **clock ("Now … IST") is ticking** every second and shows the current time, and the **LIVE** dot is blinking;
   - **"just now" / "x minutes ago"** fits: it was redeemed in front of you.
4. **Do not accept a screenshot, a photo, or a stopped screen.** A screenshot's clock does not move.
5. Write the **coupon code** on the accessory bill.

## If in doubt
- Ask the area admin to search the **coupon code** or the customer's **mobile number** in the admin panel
  (V-Fest dashboard → Participants). It shows whether the coupon is **Redeemed / Not redeemed / Expired**, the store and the
  time it was redeemed.
- An **EXPIRED** coupon cannot be redeemed or extended.

## Day one checklist (area / admin team)
- Watch **V-Fest dashboard → Today**. A red warning **"… attempts today used an IMEI that is not in the eligible list"** usually
  means a store's IMEIs are missing: collect the IMEIs from that store, import them (`imeis:import`), then run
  `campaign:validate`.
- Check **Attempts not entered** on the same screen for other repeated problems (old terms, invalid invoice, …).
