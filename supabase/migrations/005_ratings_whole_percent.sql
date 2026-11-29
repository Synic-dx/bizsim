-- Business Simulation Game: ratings may be any whole percent (each slot still totals 100).
alter table ratings drop constraint if exists ratings_pct_check;
alter table ratings add constraint ratings_pct_check check (pct between 0 and 100);
