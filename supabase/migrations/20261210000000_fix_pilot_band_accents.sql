-- Claim pilot: accented letters in band names, cities and lineup names were garbled when the seed
-- was pasted into the SQL editor ("Mari Al√© Figeman" for "Mari Alé Figeman"). Put them back.
-- Only touches text that has the garbled pairs, so it is safe to run more than once.
update public.bands
set name = replace(replace(replace(name, '√©', 'é'), '√ñ', 'Ö'), '√º', 'ü'),
    city = replace(replace(replace(city, '√©', 'é'), '√ñ', 'Ö'), '√º', 'ü')
where name like '%√%' or city like '%√%';

update public.band_seats
set name = replace(replace(replace(name, '√©', 'é'), '√ñ', 'Ö'), '√º', 'ü')
where name like '%√%';
