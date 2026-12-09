PRAGMA foreign_keys = ON;

CREATE TABLE members (
  id     INTEGER PRIMARY KEY,
  name   TEXT NOT NULL,
  street TEXT,
  joined TEXT NOT NULL DEFAULT (date('now'))
);

CREATE TABLE tools (
  id                    INTEGER PRIMARY KEY,
  name                  TEXT NOT NULL,
  category              TEXT NOT NULL,
  condition             TEXT NOT NULL DEFAULT 'good' CHECK (condition IN ('new','good','worn')),
  late_fee_per_day_cents INTEGER NOT NULL DEFAULT 0 CHECK (late_fee_per_day_cents >= 0),
  note                  TEXT
);

CREATE TABLE loans (
  id             INTEGER PRIMARY KEY,
  tool_id        INTEGER NOT NULL REFERENCES tools(id),
  member_id      INTEGER NOT NULL REFERENCES members(id),
  out_on         TEXT NOT NULL DEFAULT (date('now')),
  due_on         TEXT NOT NULL,
  returned_on    TEXT,
  late_fee_cents INTEGER NOT NULL DEFAULT 0,
  CHECK (due_on >= out_on)
);

-- A tool can only have ONE open loan. The database enforces it, not the app,
-- so two people clicking "check out" at the same moment can't both win.
CREATE UNIQUE INDEX one_open_loan_per_tool ON loans(tool_id) WHERE returned_on IS NULL;
CREATE INDEX loans_by_member ON loans(member_id);

-- When a loan is closed, charge the late fee automatically.
CREATE TRIGGER charge_late_fee
AFTER UPDATE OF returned_on ON loans
WHEN NEW.returned_on IS NOT NULL AND OLD.returned_on IS NULL
BEGIN
  UPDATE loans
  SET late_fee_cents =
        MAX(0, CAST(julianday(NEW.returned_on) - julianday(NEW.due_on) AS INTEGER))
        * (SELECT late_fee_per_day_cents FROM tools WHERE id = NEW.tool_id)
  WHERE id = NEW.id;
END;

-- One row per tool with its live status: in, out, or overdue.
CREATE VIEW tool_status AS
SELECT t.*,
       l.id     AS loan_id,
       m.name   AS borrower,
       l.due_on AS due_on,
       CASE WHEN l.id IS NULL THEN 'in'
            WHEN l.due_on < date('now') THEN 'overdue'
            ELSE 'out' END AS status,
       CASE WHEN l.due_on < date('now')
            THEN CAST(julianday('now') - julianday(l.due_on) AS INTEGER)
            ELSE 0 END AS days_over
FROM tools t
LEFT JOIN loans   l ON l.tool_id = t.id AND l.returned_on IS NULL
LEFT JOIN members m ON m.id = l.member_id;
