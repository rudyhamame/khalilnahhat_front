import {useEffect} from 'react';
import {revealBookingField} from '../lib/bookingFieldTarget';
import './bookingFieldTarget.css';

export default function useBookingFieldTarget(enabled=true){
 useEffect(()=>{
  if(!enabled)return;
  const field=new URLSearchParams(window.location.search).get('field'),hash=window.location.hash;
  if(field||hash)return revealBookingField({field,hash});
 },[enabled]);
}
