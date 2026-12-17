-- Trailerele oficiale de pe YouTube (ID-ul videoclipului), pentru filmele din program.

update cinema.movies m set trailer = t.video from (values
  (11, 'NdvqHc56lE0'),
  (10, 'irVNGjRFZGk'),
  (12, 'fS35YSjopjE'),
  (13, '8TZMtslA3UY'),
  (9, 'Mzw2ttJD2qQ'),
  (14, 'c51ND9Hdbw0'),
  (15, 'vyISuWUWcFs'),
  (16, 'FmM2giDwLAE'),
  (17, 'mbtgEE6rkxw'),
  (18, 'm08TxIsFTRI'),
  (19, 'GuCejewteF8'),
  (20, 'e9HXmMnUEdE'),
  (21, 'lK-Eqbv7-CY'),
  (22, 'gMC8kkwbIQQ')
) as t(id, video) where m.id = t.id;
