import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * V-Fest – Skill & Win Contest Terms & Conditions ("Legal Advisor Verified" document), shown for offline-coupon
 * campaigns. Wording is reproduced exactly from the document; only the layout changed: every clause carries its
 * number (1.1, 4.2 (a) …) instead of a bullet. Annexures (store POSM / tent-card copy) are not part of the
 * participant-facing terms and are not shown. Bump VFEST_TERMS_VERSION (core/config/terms.ts) on any wording change.
 */
@Component({
  selector: 'app-vfest-terms',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3>V-FEST – SKILL &amp; WIN CONTEST – TERMS &amp; CONDITIONS</h3>

    <h3>1. ORGANISER, BRAND DISCLAIMER &amp; ACCEPTANCE</h3>
    <p class="cl"><span class="n">1.1</span><span><strong>Organiser:</strong> This <strong>V-Fest – Skill &amp; Win Contest</strong> (“Contest”) is organised, funded, and managed solely
      by M/s <strong>Fangs Technology Pvt Ltd</strong> (“Organiser”), a company incorporated under the Companies Act, 2013, having its registered office at
      No. 156, 157, Mahalakshmi Building, Village Road / Nungambakkam High Road, Nungambakkam, Chennai, Tamil Nadu 600034.</span></p>
    <p class="cl"><span class="n">1.2</span><span><strong>Acceptance of Terms:</strong> By participating in the Contest, you confirm that you have read, understood,
      and unconditionally accepted these Terms &amp; Conditions (“Terms”). Store staff, Vivo Brand Ambassadors (“VBAs”), and distributors cannot
      modify these Terms or make any representations outside them. In case of any conflict between the summary POSM [Point of Sale Material]
      disclaimer in Annexure 2 and these main Terms, these main Terms shall prevail.</span></p>
    <p class="cl"><span class="n">1.3</span><span><strong>Independent Organiser Disclaimer: Vivo Mobile India Pvt Ltd</strong> and its affiliates (“VIVO”) are not
      the organisers, sponsors, or administrators of this Contest and bear no liability or responsibility whatsoever for its conduct, evaluation,
      coupon issuance, or redemption.</span></p>

    <h3>2. CONTEST PERIOD &amp; LOCATIONS</h3>
    <p class="cl"><span class="n">2.1</span><span><strong>Contest Period:</strong> The Contest runs from <strong>12:00 AM (midnight) on Monday, 30 November 2026 to
      10:00 PM on Thursday, 03 December 2026</strong> (Indian Standard Time / IST), as recorded by the Contest Application’s server clock.</span></p>
    <p class="cl"><span class="n">2.2</span><span><strong>Purchase Cut-off:</strong> For purchase-based entries (Route A), Eligible Devices must be purchased
      between <strong>10:00 AM on 30 November 2026 and 9:30 PM on 03 December 2026 (IST)</strong>. The final hour (9:00 PM to 10:00 PM on
      03 December 2026) is reserved exclusively for submitting entries.</span></p>
    <p class="cl"><span class="n">2.3</span><span><strong>Participating Stores:</strong> The Contest is valid solely at the <strong>52 Participating Stores in Chennai</strong>
      listed in <strong>Annexure 1</strong>. Purchases or entries made at any other store, website, or online marketplace are ineligible.</span></p>

    <h3>3. ELIGIBILITY &amp; EXCLUSIONS</h3>
    <p class="cl"><span class="n">3.1</span><span><strong>Who Can Enter:</strong> Participation is open exclusively to individuals who are <strong>18 years of age or older</strong>
      and are legal residents of India (“Participant”).</span></p>
    <p class="cl"><span class="n">3.2</span><span><strong>Excluded Persons:</strong> Employees, owners, partners, directors, VBAs, and <strong>immediate family members</strong>
      (spouses, parents, siblings, and children) of the Organiser, Participating Stores, Macro Distributors (“MDs”), and Contest agencies are
      strictly ineligible to participate, directly or indirectly.</span></p>

    <h3>4. HOW TO ENTER (TWO ENTRY ROUTES)</h3>
    <p class="cl"><span class="n">4.1</span><span><strong>Route A – Purchase Entry:</strong> Purchase a new, sealed-pack <strong>vivo Y11</strong> or <strong>vivo Y21</strong>
      smartphone (all authorised Indian variants and colours, each an “Eligible Device”) at its normal retail selling price (with no extra contest
      fee or price markup) from a Participating Store during the Purchase Period. You must obtain a valid GST tax invoice displaying the device
      model, IMEI, invoice number, and date and time of sale.</span></p>
    <p class="cl"><span class="n">4.2</span><span><strong>Submission Steps:</strong> Within <strong>24 hours</strong> of the invoice date and time (for Route A) and strictly
      before <strong>10:00 PM IST on 30 November 2026</strong>, open the Contest Application (“https://fangscontest.com”) and complete the following steps:</span></p>
    <p class="cl sub"><span class="n">(a)</span><span>Enter your full name and mobile number, and verify the number via <strong>Store vivo Promoter</strong>;</span></p>
    <p class="cl sub"><span class="n">(b)</span><span>Select the Participating Store name, and for Route A entries, enter the GST Invoice Number, Invoice Date/Time,
      and Device <strong>IMEI 1</strong>;</span></p>
    <p class="cl sub"><span class="n">(c)</span><span>Answer one (1) multiple-choice product question about vivo smartphones and complete the creative tagline:
      <em>“I love vivo because __________________”</em> (maximum 15 words); and</span></p>
    <p class="cl sub"><span class="n">(d)</span><span>Tick the mandatory checkbox accepting these Terms and the Data Privacy Notice (Clause 8), and submit your entry.</span></p>
    <p class="cl"><span class="n">4.4</span><span><strong>Entry Limits &amp; Accuracy:</strong> Under Route A, each unique device IMEI permits one (1) entry. You must
      personally review all details on the screen before confirming before submission; the Organizer is not responsible for clerical or
      typographical errors made while store staff or VBAs assist you.</span></p>

    <h3>5. SKILL-BASED EVALUATION, DAILY QUOTA &amp; COUPON VALUES</h3>
    <p class="cl"><span class="n">5.1</span><span><strong>Daily Evaluations:</strong> Four (4) daily evaluations will be conducted at <strong>10:00 PM IST on 30, 01, 02, and
      03 November- December 2026</strong> (each a “Cut-off”). Valid entries submitted on or before a 10:00 PM Cut-off join that day’s evaluation.
      Entries submitted after 10:00 PM (while still within the 24-hour purchase window and before 10:00 PM on 03 December 2026) join the next
      day’s evaluation.</span></p>
    <p class="cl"><span class="n">5.2</span><span><strong>Winner Selection (Pure Skill – No Random Draw):</strong> Winners are selected solely on the basis of
      <strong>skill</strong>—specifically, answering the product question correctly and the creativity, originality, and relevance of the tagline as
      assessed by an independent judging panel using a structured scoring rubric. <strong>No random draw, lot, or game of chance is used at any
      stage.</strong></span></p>
    <p class="cl"><span class="n">5.3</span><span><strong>Coupon Pool &amp; Value Breakdown:</strong> A fixed pool of up to <strong>100 mobile accessory coupons</strong>
      with a maximum aggregate value of <strong>Rs. 55,500</strong> is available across the 4-day Contest (up to 25 coupons per day: 15 from the
      Y11 / General Pool and 10 from the Y21 Pool). Coupon tiers are awarded based on skill evaluation rankings:</span></p>
    <table>
      <thead>
        <tr><th>Entry Pool</th><th>Prize Tier</th><th>Coupon Value</th><th>Total Coupons</th><th>Daily Quota / Schedule</th><th>Total Pool Value</th></tr>
      </thead>
      <tbody>
        <tr><td>Y11 / General Pool (Route A Y11 &amp; Route B)</td><td>Top Tier</td><td><strong>Rs. 1,500</strong></td><td>3</td>
          <td>1 each on Days 1, 2 &amp; 3(organize have rights to change the days)</td><td>Rs. 4,500</td></tr>
        <tr><td>Y11 / General Pool (Route A Y11 &amp; Route B)</td><td>Mid Tier</td><td><strong>Rs. 750</strong></td><td>12</td>
          <td>3 per day (Days 1–4)</td><td>Rs. 9,000</td></tr>
        <tr><td>Y11 / General Pool (Route A Y11 &amp; Route B)</td><td>Base Tier</td><td><strong>Rs. 400</strong></td><td>45</td>
          <td>11/day (Days 1–3); 12 (Day 4)</td><td>Rs. 18,000</td></tr>
        <tr><td>Y21 Pool (Route A vivo Y21)</td><td>Top Tier</td><td><strong>Rs. 2,000</strong></td><td>1</td>
          <td>1 on Day 4 (Grand Finale)</td><td>Rs. 2,000</td></tr>
        <tr><td>Y21 Pool (Route A vivo Y21)</td><td>Mid Tier</td><td><strong>Rs. 1,000</strong></td><td>5</td>
          <td>1/day (Days 1–3); 2 (Day 4)</td><td>Rs. 5,000</td></tr>
        <tr><td>Y21 Pool (Route A vivo Y21)</td><td>Base Tier</td><td><strong>Rs. 500</strong></td><td>34</td>
          <td>9/day (Days 1–3); 7 (Day 4)</td><td>Rs. 17,000</td></tr>
        <tr class="total"><td><strong>TOTAL CONTEST POOL</strong></td><td><strong>All Tiers</strong></td><td><strong>Rs. 400 – 2,000</strong></td>
          <td><strong>100</strong></td><td><strong>Up to 25 Coupons / Day</strong></td><td><strong>Rs. 55,500</strong></td></tr>
      </tbody>
    </table>
    <p class="note"><em>Note on Unclaimed Quotas: If valid entries in a pool on any day are fewer than that day’s quota, all qualifying entries win
      and any unallocated daily coupons lapse immediately without carrying forward to subsequent days or other pools.</em></p>

    <h3>6. COUPON NOTIFICATION, VALIDITY &amp; REDEMPTION</h3>
    <p class="cl"><span class="n">6.1</span><span><strong>Winner Notification:</strong> Winners receive an on-screen confirmation in the Application and stating the
      unique coupon code, coupon value, Participating Store name, and exact expiry timestamp. If an SMS is delayed, the Participating Store can
      verify status in the Application.</span></p>
    <p class="cl"><span class="n">6.2</span><span><strong>Strict 24-Hour Validity:</strong> Each coupon is valid for <strong>24 hours</strong> from the 10:00 PM evaluation
      time in which it was won (for example, a coupon won on 30 November at 10:00 PM expires on 01st December at 10:00 PM; coupons won on 03rd Dec
      at 10:00 PM expire on 04th December 2026 at 10:00 PM). Expired coupons lapse automatically and cannot be revived or extended.</span></p>
    <p class="cl"><span class="n">6.3</span><span><strong>Redemption Rules:</strong> Coupons are subject to the following mandatory conditions:</span></p>
    <p class="cl sub"><span class="n">(a)</span><span><strong>Store Lock:</strong> Redeemable <strong>only at the exact Participating Store</strong> from which the
      Eligible Device was purchased.</span></p>
    <p class="cl sub"><span class="n">(b)</span><span><strong>Eligible Products:</strong> Valid <strong>only for mobile accessories</strong> sold by that store (cases,
      covers, chargers, cables, earphones, and screen guards) at normal retail prices. Cannot be used for smartphones, SIM cards, recharges, gift
      cards, or repair services.</span></p>
    <p class="cl sub"><span class="n">(c)</span><span><strong>Single Bill &amp; No Balance Refund:</strong> Must be redeemed in a single visit and single invoice. If
      the accessory bill exceeds the coupon value, the winner pays the balance. If the bill is less than the coupon value, the unused balance
      lapses with no cash back or carry-forward.</span></p>
    <p class="cl sub"><span class="n">(d)</span><span><strong>Non-Transferable:</strong> Coupons are personal to the winner, have no cash alternative, cannot be sold
      or clubbed with another Contest coupon.</span></p>

    <h3>7. RETURNS, CANCELLATIONS &amp; DISQUALIFICATION</h3>
    <p class="cl"><span class="n">7.1</span><span><strong>Device Returns &amp; Cancellations:</strong> If an Eligible Device is returned, cancelled, or reversed
      (including EMI or consumer finance cancellation) under the store’s return policy or applicable law, the linked Contest entry and coupon shall
      automatically stand cancelled. If the coupon has already been redeemed prior to such return or reversal, the Organiser reserves the right to
      deduct or recover the redeemed coupon value.</span></p>
    <p class="cl"><span class="n">7.2</span><span><strong>Fraud &amp; Disqualification:</strong> The Organiser may reject any entry, cancel any coupon, or disqualify
      any Participant who provides false or misleading details, submits duplicate/altered/invalid IMEIs or invoices, uses multiple identities or
      mobile numbers, uses automated bots/scripts, belongs to an excluded group under Clause 3.2, or otherwise breaches these Terms.</span></p>

    <h3>8. DATA PRIVACY &amp; TELECOM COMMUNICATIONS</h3>
    <p class="cl"><span class="n">8.1</span><span><strong>Data Collected:</strong> The Organiser collects your name, mobile number, device IMEI, GST invoice details,
      store name, payment mode, tagline submission, and coupon redemption logs.</span></p>
    <p class="cl"><span class="n">8.2</span><span><strong>Purpose, Sharing &amp; Retention:</strong> Personal data is processed strictly to verify entries, evaluate
      skill submissions, issue and redeem coupons, prevent fraud, and settle accounts between the Organiser, the Participating Store, the serving
      Macro Distributor, and <strong>vivo group entities</strong>. Data is retained for <strong>180 days</strong> after the Contest ends (or longer where
      mandated by tax or statutory audit laws) and is thereafter permanently deleted or anonymised, in compliance with the Information Technology
      Act, 2000 and the Digital Personal Data Protection Act, 2023. You may request access, correction, or consent withdrawal by contacting the
      Grievance Officer in Clause 10.4.</span></p>

    <h3>9. BRAND PROTECTION, INTELLECTUAL PROPERTY &amp; PUBLICITY</h3>
    <p class="cl"><span class="n">9.1</span><span><strong>Publicity:</strong> Winners’ names or photographs will not be published in promotional material without
      obtaining the winner’s separate written consent.</span></p>
    <p class="cl"><span class="n">9.2</span><span><strong>Fair Conduct &amp; Reputation:</strong> Honest consumer feedback and statutory complaints are welcomed and
      unaffected by this clause. However, Participants must not publish false, malicious, or defamatory statements damaging the goodwill or
      reputation of the Organiser, <strong>vivo</strong>, or the Contest. Any breach may result in disqualification and civil legal remedies.</span></p>
    <p class="cl"><span class="n">9.3</span><span><strong>Intellectual Property &amp; Trademarks:</strong> “vivo”, “vivo Y11”, “vivo Y21”, and all related logos and
      marks are registered trademarks of <strong>vivo Mobile Communication Co., Ltd.</strong> and/or its affiliates, and are used by the Organiser
      strictly under authorisation for promotional purposes. Nothing in these Terms grants any Participant any right or license to use vivo’s
      trademarks or intellectual property.</span></p>

    <h3>10. LIABILITY, TAX, GRIEVANCE REDRESSAL &amp; GOVERNING LAW</h3>
    <p class="cl"><span class="n">10.1</span><span><strong>Limitation of Liability:</strong> To the fullest extent permitted by law, the Organiser shall not be liable
      for indirect or consequential losses, third-party telecom/SMS gateway delays, or store closures beyond its reasonable control. Nothing in these
      Terms limits any statutory rights available to you under the <strong>Consumer Protection Act, 2019</strong>.</span></p>
    <p class="cl"><span class="n">10.2</span><span><strong>Force Majeure &amp; Modifications:</strong> The Organiser may modify, suspend, or cancel the Contest if
      necessitated by technical failure, widespread fraud, regulatory/government orders, or force majeure events beyond its control. Valid coupons
      already issued prior to any suspension or cancellation will be honoured until their scheduled expiry unless prohibited by law.</span></p>
    <p class="cl"><span class="n">10.3</span><span><strong>Taxes:</strong> Any taxes, levies, or statutory charges applicable to a coupon or prize are the sole
      responsibility of the winning Participant.</span></p>
    <p class="cl"><span class="n">10.4</span><span><strong>Governing Law &amp; Jurisdiction:</strong> These Terms are governed by the laws of India. Subject to your
      statutory right to approach a competent Consumer Disputes Redressal Commission, the courts at <strong>Chennai, Tamil Nadu</strong> shall have
      exclusive jurisdiction over all disputes arising out of this Contest.</span></p>
  `,
  styles: `
    :host { display: block; }
    h3 { font-size: 16px; line-height: 1.3; margin: 20px 0 8px; color: var(--terms-heading); }
    h3:first-child { margin-top: 4px; }
    .cl { display: grid; grid-template-columns: 2.6em 1fr; gap: 0 6px; margin: 0 0 10px; }
    .cl.sub { margin-left: 2.6em; grid-template-columns: 2em 1fr; }
    .n { font-weight: 700; color: var(--terms-heading); font-variant-numeric: tabular-nums; }
    .note { margin: 0 0 12px; font-size: 14px; }
    table { display: block; max-width: 100%; overflow-x: auto; margin: 0 0 12px; border-collapse: collapse; font-size: 13px; -webkit-overflow-scrolling: touch; }
    th, td { border: 1px solid var(--terms-border); padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: var(--terms-table-head); }
    .total td { background: #eef4f9; }
  `,
})
export class VfestTermsComponent {}
