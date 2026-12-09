INSERT INTO members (name, street) VALUES
 ('Maya Okafor','Linden Row'), ('Tomasz Wrona','Linden Row'), ('Priya Raman','Cobb Lane'),
 ('Dale Whitfield','Cobb Lane'), ('Inès Marchetti','Orchard Close');

INSERT INTO tools (name, category, condition, late_fee_per_day_cents, note) VALUES
 ('Cordless drill, 18V',     'Power',       'good', 100, 'Two batteries. Bring them back charged.'),
 ('Orbital sander',          'Power',       'good', 100, 'Takes 125 mm hook-and-loop discs.'),
 ('Mitre saw',               'Power',       'new',  200, 'Blade guard stays on, please.'),
 ('Wet tile saw',            'Power',       'worn', 300, 'Clean out the tray before returning.'),
 ('Extension ladder, 6 m',   'Ladders',     'good', 200, 'Needs a second person to carry.'),
 ('Pressure washer',         'Cleaning',    'good', 200, 'Hose and lance in the blue bag.'),
 ('Hedge trimmer',           'Garden',      'good', 100, NULL),
 ('Post-hole digger',        'Garden',      'worn',  50, NULL),
 ('Wheelbarrow',             'Garden',      'good',  50, 'Tyre pressure is 30 psi.'),
 ('Soldering station',       'Electronics', 'new',  100, 'Leaded and lead-free tips included.'),
 ('Multimeter',              'Electronics', 'good',  50, NULL),
 ('Stud finder',             'Hand',        'good',  50, NULL),
 ('Torque wrench',           'Hand',        'new',  100, 'Dial it back to zero after use.'),
 ('Hand truck',              'Hand',        'good',  50, NULL);

-- Dates are relative to "today" so the demo always has something overdue.
INSERT INTO loans (tool_id, member_id, out_on, due_on) VALUES
 (1, 2, date('now','-9 days'), date('now','-2 days')),
 (5, 3, date('now','-2 days'), date('now','+5 days')),
 (6, 1, date('now','-4 days'), date('now','+3 days')),
 (9, 4, date('now','-12 days'), date('now','-5 days'));

INSERT INTO loans (tool_id, member_id, out_on, due_on, returned_on, late_fee_cents) VALUES
 (3, 5, date('now','-30 days'), date('now','-23 days'), date('now','-21 days'), 400),
 (7, 1, date('now','-20 days'), date('now','-13 days'), date('now','-14 days'), 0);
