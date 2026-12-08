import {useEffect} from 'react';
import {revealBookingField} from '../lib/bookingFieldTarget';
import './bookingFieldTarget.css';

export default function useBookingFieldTarget(enabled=true){
 const search=typeof window==='undefined'?'':window.location.search,hash=typeof window==='undefined'?'':window.location.hash;
 useEffect(()=>{
  if(!enabled)return;
  const field=new URLSearchParams(search).get('field');
  if(field||hash)return revealBookingField({field,hash});
 },[enabled,search,hash]);
}
