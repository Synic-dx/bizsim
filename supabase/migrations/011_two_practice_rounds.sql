-- Two practice rounds, numbered -1 and 0, so real rounds keep 1..N.
alter table rounds drop constraint if exists rounds_round_no_check;
alter table rounds add constraint rounds_round_no_check check (round_no between -1 and 14);
