-- Opcjonalny odnośnik do tutoriala wideo (ustawiany przez admina/autora ćwiczenia)
ALTER TABLE exercises ADD COLUMN video_url VARCHAR(500);

-- Bezpieczne, publiczne i stabilne: kanały/filmy wskazuje admin w panelu; seed zostawiamy pusty,
-- a interfejs generuje wyszukiwanie tutoriali dla każdego ćwiczenia.
