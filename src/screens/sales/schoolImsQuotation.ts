import type { SchoolImsEstimate, SavedPlan } from './schoolImsPricing';

export type QuotationDetails = {
  school: string;
  repName: string;
  email: string;
  phone: string;
};

export type SchoolImsQuotation = QuotationDetails & {
  plan: SavedPlan;
  estimate: Omit<SchoolImsEstimate, 'rate'> & { rate: number };
  issuedOn: Date;
  official?: import('../../services/salesWorkspace').Snapshot & {number:string;version:number};
};

export const quotationWidth = 794;

const number = new Intl.NumberFormat('en-IN');
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' });
const htmlEntities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (value: string) => value.replace(/[&<>"']/g, (char) => htmlEntities[char]);

export function quotationFilename(school: string) {
  const words = school.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-');
  const name = Array.from(words).slice(0, 56).join('').replace(/^-+|-+$/g, '');
  return ['SchoolIMS', name, 'Quotation'].filter(Boolean).join('-') + '.pdf';
}

export function quotationMarkup({ school, repName, email, phone, plan, estimate, issuedOn, official }: SchoolImsQuotation) {
  return `<article class="schoolims-quote">
    <header>
      <div class="wordmark">SchoolIMS</div>
      <div class="date">${escape(date.format(issuedOn))}</div>
      <h1>${official ? 'Software quotation · '+escape(official.number)+' v'+official.version : 'Pricing estimate'}</h1>
      <p class="note">${official ? 'Valid through '+escape(official.validity_date) : 'Indicative only. Request a numbered quotation from the sales team.'}</p>
    </header>
    <section class="recipient">
      <p class="label">Prepared for</p>
      <h2>${escape(school)}</h2>
    </section>
    <section class="plan">
      <p class="label">Proposed plan</p>
      <h2>${escape(plan)}</h2>
      <table>
        <tbody>
          <tr><th scope="row">Student enrollment</th><td>${number.format(estimate.students)}</td></tr>
          <tr><th scope="row">Rate per student per month</th><td>${inr.format(estimate.rate)}</td></tr>
          <tr class="total"><th scope="row">Monthly total</th><td>${inr.format(estimate.monthly)}</td></tr>
          <tr><th scope="row">12-month estimate</th><td>${inr.format(estimate.annual)}</td></tr>
          ${official ? `<tr><th scope="row">Discount</th><td>${official.discount}%</td></tr>
          <tr><th scope="row">12-month subscription</th><td>${inr.format(official.subscription)}</td></tr>
          <tr><th scope="row">Setup / migration</th><td>${inr.format(official.setup)} / ${inr.format(official.migration)}</td></tr>
          <tr><th scope="row">Tax amount</th><td>${inr.format(official.tax)}</td></tr>
          <tr class="total"><th scope="row">First-year total</th><td>${inr.format(official.total)}</td></tr>` : ''}
        </tbody>
      </table>
      <p class="note">All amounts are in INR. The 12-month estimate assumes the same enrollment for all 12 months.</p>
      ${official ? `<p class="note">${escape(official.custom_terms || 'Subscription only. Confirm implementation, training, support, payment and renewal terms separately.')}</p>` : ''}
    </section>
    <footer>
      <p class="label">Sales contact</p>
      <p class="rep">${escape(repName)}</p>
      ${email ? `<p>${escape(email)}</p>` : ''}
      ${phone ? `<p>${escape(phone)}</p>` : ''}
    </footer>
  </article>`;
}

export const quotationStyles = `
  .schoolims-quote, .schoolims-quote * { box-sizing: border-box; }
  .schoolims-quote {
    width: ${quotationWidth}px; padding: 54px; margin: 0 auto; color: #211e31;
    background: #fff; font: 17px/1.5 Arial, "Noto Sans", sans-serif;
    overflow-wrap: anywhere;
  }
  .schoolims-quote h1, .schoolims-quote h2, .schoolims-quote p { margin: 0; }
  .schoolims-quote header { border-top: 5px solid #5036a7; padding: 24px 0; border-bottom: 1px solid #ded9ed; }
  .schoolims-quote .wordmark { float: left; color: #4830a1; font-size: 20px; font-weight: bold; }
  .schoolims-quote .date { float: right; color: #545065; padding-top: 3px; }
  .schoolims-quote h1 { clear: both; padding-top: 16px; font-size: 42px; line-height: 1.16; }
  .schoolims-quote .recipient { padding: 26px 0; }
  .schoolims-quote .label {
    color: #4b3c7a; text-transform: uppercase; letter-spacing: 1px; font-size: 12px; font-weight: bold;
  }
  .schoolims-quote h2 { margin-top: 5px; font-size: 28px; line-height: 1.23; }
  .schoolims-quote .plan { padding: 22px 24px; background: #f3f0fa; border: 1px solid #ded9ed; border-radius: 14px; }
  .schoolims-quote table { width: 100%; border-collapse: collapse; margin: 16px 0 12px; table-layout: fixed; }
  .schoolims-quote th, .schoolims-quote td { text-align: left; padding: 10px 0; border-bottom: 1px solid #ded9ed; }
  .schoolims-quote th { width: 58%; font-weight: normal; padding-right: 8px; }
  .schoolims-quote td { text-align: right; font-weight: bold; }
  .schoolims-quote .total th, .schoolims-quote .total td { color: #39258b; font-size: 20px; font-weight: bold; }
  .schoolims-quote .note { color: #545065; font-size: 14px; }
  .schoolims-quote footer { margin-top: 30px; border-top: 1px solid #ded9ed; padding-top: 20px; }
  .schoolims-quote footer .rep { font-weight: bold; font-size: 20px; margin-top: 5px; }
  .schoolims-quote footer p { margin-bottom: 2px; }
`;
