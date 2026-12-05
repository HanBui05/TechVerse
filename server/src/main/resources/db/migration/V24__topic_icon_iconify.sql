-- Topic icons become Iconify ids '<set>:<name>' from an allowed set; existing simple-icons slugs keep their look.
-- Same pattern as CreateTopicRequest/UpdateTopicRequest.
ALTER TABLE topics DROP CONSTRAINT topics_icon_slug_check;
ALTER TABLE topics ALTER COLUMN icon TYPE varchar(100);
UPDATE topics SET icon = 'simple-icons:' || icon WHERE icon IS NOT NULL;
ALTER TABLE topics ADD CONSTRAINT topics_icon_check
    CHECK (icon IS NULL OR icon ~ '^(logos|devicon|lucide|simple-icons):[a-z0-9]+(-[a-z0-9]+)*$');
