import CanadianPhoneInput from './CanadianPhoneInput';
import {bookingText} from '../lib/bookingUiText';

// The same personal fields for Google onboarding and the dashboard.
export default function ClientPersonalFields({form,onChange,ar=false,disabled=false}){
 const tr=text=>bookingText(text,ar);
 return <>
  <label>{tr('First name *')}<input data-booking-field="customer.firstName" name="firstName" required maxLength={60} autoComplete="given-name" value={form.firstName} disabled={disabled} onChange={e=>onChange('firstName',e.target.value)}/></label>
  <label>{tr('Last name *')}<input data-booking-field="customer.lastName" name="lastName" required maxLength={60} autoComplete="family-name" value={form.lastName} disabled={disabled} onChange={e=>onChange('lastName',e.target.value)}/></label>
  <label className="cw-profile-wide">{tr('Phone number *')}<CanadianPhoneInput data-booking-field="customer.phone" name="phoneNumber" required maxLength={30} autoComplete="tel" value={form.phoneNumber} placeholder="+1 (416) 555-0123" disabled={disabled} onChange={value=>onChange('phoneNumber',value)}/></label>
  <label className="cw-profile-wide"><span>{tr('Company name')} <small>{tr('(optional)')}</small></span><input data-booking-field="customer.company" name="company" maxLength={120} autoComplete="organization" value={form.company} disabled={disabled} onChange={e=>onChange('company',e.target.value)}/></label>
 </>;
}
