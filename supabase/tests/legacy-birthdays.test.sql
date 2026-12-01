-- Birthdays are gone from profiles and members can't reach the moved copies.
do $$
begin
  perform tests.ok(not exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'birthday'), 'profiles has no birthday column');
  perform tests.ok(not exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'discoverable_profiles' and column_name = 'birthday'), 'discoverable_profiles has no birthday column');
  perform tests.ok(not exists (select 1 from public.profiles where adult_confirmed_at is null), 'every profile is adult-confirmed');

  -- In the legacy replay, the early sign-up's birthday was moved, not lost.
  perform tests.ok(not exists (select 1 from public.profiles where username = 'legacy_lena')
    or exists (select 1 from public.legacy_birthdays b join public.profiles p on p.id = b.profile_id where p.username = 'legacy_lena' and b.birthday = '1990-01-01'),
    'legacy birthday moved to the private table');

  perform tests.connect(tests.musician('lb_a'), tests.musician('lb_b'));
  insert into public.legacy_birthdays (profile_id, birthday) select id, '1990-01-01' from public.profiles where username = 'lb_a';
  perform tests.login((select id from public.profiles where username = 'lb_b'));
  perform tests.denied('select 1 from public.legacy_birthdays', 'members cannot read legacy birthdays');
  perform tests.ok(tests.rows('select 1 from public.profiles where username = ''lb_a''') = 1, 'members still read finished profiles');
  perform tests.ok(tests.rows('select 1 from public.discoverable_profiles where username = ''lb_a''') = 1, 'discovery still lists finished profiles');
  perform tests.anon();
  perform tests.denied('select 1 from public.legacy_birthdays', 'anon cannot read legacy birthdays');
end $$;
