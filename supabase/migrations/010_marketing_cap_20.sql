-- Marketing range per slot is now 0 to 20 (was 40).
alter table games alter column marketing_cap set default 20;
update app_settings set default_rules = jsonb_set(default_rules, '{marketing_cap}', '20'::jsonb), updated_at = now() where id = 1;
update games set marketing_cap = 20 where status in ('draft', 'open');
