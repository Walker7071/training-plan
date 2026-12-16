-- V6: English becomes the default language.
-- * Exercises: `name` / `description` / `instructions` hold the default (English) text; the Polish text moves to *_pl columns.
-- * Users get a stored UI/e-mail locale; accounts that existed before this migration were created in the Polish UI.

ALTER TABLE exercises
    ADD COLUMN name_pl         VARCHAR(150),
    ADD COLUMN description_pl  TEXT,
    ADD COLUMN instructions_pl TEXT;

ALTER TABLE users ADD COLUMN locale VARCHAR(5) NOT NULL DEFAULT 'en';
UPDATE users SET locale = 'pl';

-- Move the seeded Polish texts to *_pl and store the English ones as the default.
UPDATE exercises e
SET name_pl        = e.name,
    description_pl = e.description,
    name           = v.en_name,
    description    = v.en_desc
FROM (VALUES
    ('Wyciskanie sztangi leżąc', 'Barbell bench press', 'The staple chest exercise. Shoulder blades retracted, bar lowered to the lower part of the sternum.'),
    ('Wyciskanie hantli leżąc', 'Dumbbell bench press', 'Longer range of motion than with a barbell, good for beginners.'),
    ('Wyciskanie hantli na skosie dodatnim', 'Incline dumbbell press', 'Emphasis on the upper chest. Bench set at 30–40°.'),
    ('Wyciskanie sztangi na ławce skośnej', 'Incline barbell press', 'Barbell version, emphasis on the upper chest.'),
    ('Rozpiętki z hantlami', 'Dumbbell fly', 'Chest isolation. Keep the elbows slightly bent throughout the movement.'),
    ('Rozpiętki na wyciągach (crossover)', 'Cable crossover', 'Constant tension on the muscle thanks to the cables.'),
    ('Pompki', 'Push-up', 'The classic bodyweight exercise. Body in one line from head to heels.'),
    ('Pompki na poręczach (dipy)', 'Parallel bar dips', 'Targets the lower chest and triceps. Torso leaning slightly forward.'),
    ('Wyciskanie żołnierskie (OHP)', 'Overhead press (OHP)', 'Standing barbell press overhead. Brace the abs and glutes.'),
    ('Wyciskanie hantli nad głowę', 'Dumbbell shoulder press', 'Seated or standing press, easier on the shoulders than a barbell.'),
    ('Unoszenie hantli bokiem', 'Lateral raise', 'Isolates the lateral deltoid. Lead with the elbows, not the hands.'),
    ('Unoszenie ramion przed siebie', 'Front raise', 'Isolates the front deltoid.'),
    ('Face pull', 'Face pull', 'Pull the rope to the face. Great for shoulder health and the rear deltoid.'),
    ('Odwrotne rozpiętki', 'Reverse fly', 'Targets the rear deltoids and the muscles between the shoulder blades.'),
    ('Podciąganie nachwytem', 'Pull-up (overhand grip)', 'The king of back exercises. Full hang at the bottom, chin over the bar at the top.'),
    ('Podciąganie podchwytem', 'Chin-up (underhand grip)', 'More biceps involvement than the overhand pull-up.'),
    ('Podciąganie australijskie', 'Inverted row (Australian pull-up)', 'Pull the body up to a low bar. A good progression before pull-ups.'),
    ('Ściąganie drążka wyciągu górnego', 'Lat pulldown', 'A machine alternative to pull-ups.'),
    ('Wiosłowanie sztangą', 'Barbell row', 'A heavy exercise for back thickness. Flat back, torso at about 45°.'),
    ('Wiosłowanie hantlą jednorącz', 'One-arm dumbbell row', 'Rowing supported on a bench, long range of motion.'),
    ('Wiosłowanie na wyciągu siedząc', 'Seated cable row', 'Controlled rowing with an emphasis on squeezing the shoulder blades together.'),
    ('Pullover z hantlą', 'Dumbbell pullover', 'Stretches the lats and the chest.'),
    ('Martwy ciąg', 'Deadlift', 'The fundamental strength exercise for the whole posterior chain.'),
    ('Rumuński martwy ciąg', 'Romanian deadlift', 'Emphasis on the hamstrings and glutes. Knees slightly bent, hips pushed back.'),
    ('Szrugsy ze sztangą', 'Barbell shrug', 'Shoulder elevation – isolates the trapezius.'),
    ('Prostowanie grzbietu na ławce rzymskiej', 'Back extension (Roman chair)', 'Strengthens the spinal erectors and glutes.'),
    ('Uginanie ramion ze sztangą', 'Barbell curl', 'The classic biceps exercise. No swinging of the torso.'),
    ('Uginanie ramion z hantlami (młotkowe)', 'Hammer curl', 'The neutral grip also works the brachialis and forearms.'),
    ('Uginanie ramion na modlitewniku', 'Preacher curl', 'Biceps isolation with the arms supported.'),
    ('Prostowanie ramion na wyciągu', 'Cable triceps pushdown', 'Triceps isolation. Elbows close to the torso.'),
    ('Wyciskanie francuskie', 'Skull crusher', 'A triceps exercise using an EZ bar.'),
    ('Wyciskanie sztangi wąskim chwytem', 'Close-grip bench press', 'A heavy triceps exercise.'),
    ('Uginanie nadgarstków', 'Wrist curl', 'Strengthens the forearms.'),
    ('Przysiad ze sztangą', 'Barbell squat', 'The king of leg exercises. Knees in line with the feet, neutral back.'),
    ('Przysiad przedni', 'Front squat', 'Bar in front, more emphasis on the quads and core.'),
    ('Przysiad goblet', 'Goblet squat', 'A squat holding a dumbbell or kettlebell at the chest. Good for beginners.'),
    ('Wykroki z hantlami', 'Dumbbell lunge', 'A unilateral exercise for the legs and glutes.'),
    ('Przysiad bułgarski', 'Bulgarian split squat', 'Rear foot elevated on a bench. A demanding leg exercise.'),
    ('Wyciskanie nogami na suwnicy', 'Leg press', 'A safe leg exercise that allows heavy loads.'),
    ('Prostowanie nóg na maszynie', 'Leg extension', 'Quadriceps isolation.'),
    ('Uginanie nóg leżąc', 'Lying leg curl', 'Hamstring isolation.'),
    ('Hip thrust', 'Hip thrust', 'The best glute exercise. Fully extend the hips at the top.'),
    ('Przywodzenie nóg na maszynie', 'Hip adductor machine', 'Adductor isolation.'),
    ('Wspięcia na palce stojąc', 'Standing calf raise', 'A calf exercise with the knee straight.'),
    ('Wspięcia na palce siedząc', 'Seated calf raise', 'Emphasis on the soleus.'),
    ('Unoszenie palców stóp', 'Tibialis raise', 'Strengthens the tibialis anterior, helps prevent shin injuries.'),
    ('Plank (deska)', 'Plank', 'An isometric exercise for the whole core.'),
    ('Spięcia brzucha', 'Crunch', 'The classic ab crunch. Lift only the upper back off the floor.'),
    ('Unoszenie nóg w zwisie', 'Hanging leg raise', 'An advanced exercise for the lower abs.'),
    ('Russian twist', 'Russian twist', 'Torso rotations for the obliques.'),
    ('Allahy (spięcia na wyciągu)', 'Cable crunch', 'Weighted ab crunches on a high cable.'),
    ('Pallof press', 'Pallof press', 'An anti-rotation core exercise.'),
    ('Skłony boczne z hantlą', 'Dumbbell side bend', 'Isolates the obliques.'),
    ('Wymachy kettlebell', 'Kettlebell swing', 'A dynamic hip-hinge exercise for the glutes and hamstrings.'),
    ('Izometryczne ćwiczenie szyi', 'Isometric neck exercise', 'Hand resistance against head movement in four directions.'),
    ('Rozciąganie zginaczy bioder', 'Hip flexor stretch', 'Lunge with the knee down, stretches the front of the hip.'),
    ('Kot–krowa', 'Cat–cow', 'Spine mobilization on all fours.'),
    ('Bieg na bieżni', 'Treadmill run', 'Cardio with adjustable intensity.'),
    ('Rower stacjonarny', 'Stationary bike', 'Low-impact cardio that is easy on the joints.'),
    ('Wiosłowanie na ergometrze', 'Rowing machine', 'Full-body cardio.'),
    ('Skakanka', 'Jump rope', 'Fast cardio that improves coordination.')
) AS v(pl_name, en_name, en_desc)
WHERE e.name = v.pl_name AND e.name_pl IS NULL;

CREATE INDEX idx_exercises_name_pl ON exercises (lower(name_pl));
