begin;
alter table public.nutrient_reference_values
 add column ear numeric check(ear>0 and ear<=amount),
 drop constraint nutrient_reference_values_pkey,
 add primary key(nutrient,sex,age_min,source);
commit;
