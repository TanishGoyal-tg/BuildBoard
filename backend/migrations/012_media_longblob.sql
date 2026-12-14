USE buildboard;

-- ----------------------------------------------------------------------
-- Milestone 12: Expand media_files.file_data from MEDIUMBLOB to LONGBLOB
-- to support cloud-persisted demo walkthrough videos up to 50 MB.
-- ----------------------------------------------------------------------

ALTER TABLE media_files
  MODIFY COLUMN file_data LONGBLOB NOT NULL;
