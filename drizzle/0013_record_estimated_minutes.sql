ALTER TABLE records ADD COLUMN estimated_minutes INTEGER
  CHECK (estimated_minutes IS NULL OR (typeof(estimated_minutes) = 'integer' AND estimated_minutes BETWEEN 1 AND 9007199254740991));
