USE buildboard;

-- ----------------------------------------------------------------------
-- Milestone 11: Database View & Enrollment Integrity Trigger
-- ----------------------------------------------------------------------

CREATE OR REPLACE VIEW vw_product_summary AS
SELECT
  p.id,
  p.slug,
  p.name,
  p.tagline,
  p.stage,
  p.enrollment_paused,
  p.enrollment_limit,
  p.views_count,
  p.created_at,
  u.email AS creator_email,
  JSON_UNQUOTE(JSON_EXTRACT(up.profile_data, '$.displayName')) AS creator_name,
  JSON_UNQUOTE(JSON_EXTRACT(up.profile_data, '$.username')) AS creator_username,
  (SELECT COUNT(*) FROM product_enrollments pe WHERE pe.product_id = p.id) AS enrollment_count,
  (SELECT COUNT(*) FROM product_feedback pf WHERE pf.product_id = p.id) AS feedback_count
FROM products p
LEFT JOIN users u ON u.id = p.creator_id
LEFT JOIN user_profiles up ON up.user_id = p.creator_id;

DROP TRIGGER IF EXISTS trg_check_product_enrollment;

DELIMITER //

CREATE TRIGGER trg_check_product_enrollment
BEFORE INSERT ON product_enrollments
FOR EACH ROW
BEGIN
  DECLARE v_paused BOOLEAN;
  DECLARE v_limit INT UNSIGNED;
  DECLARE v_current_count INT UNSIGNED;

  SELECT enrollment_paused, enrollment_limit
    INTO v_paused, v_limit
    FROM products
   WHERE id = NEW.product_id;

  IF v_paused = TRUE THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Enrollment is currently paused for this product';
  END IF;

  IF v_limit IS NOT NULL THEN
    SELECT COUNT(*)
      INTO v_current_count
      FROM product_enrollments
     WHERE product_id = NEW.product_id;

    IF v_current_count >= v_limit THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Enrollment limit reached for this product';
    END IF;
  END IF;
END //

DELIMITER ;
