-- Business Simulation Game: practice round + 14 scored rounds.
alter table rounds drop constraint if exists rounds_round_no_check;
alter table rounds add constraint rounds_round_no_check check (round_no between 0 and 14);
