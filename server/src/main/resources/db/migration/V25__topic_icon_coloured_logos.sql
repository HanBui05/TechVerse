-- Iconify's simple-icons set has no brand colours (the old bundle coloured them from its own hex), so stored
-- simple-icons ids now render black. Move the ones with a logos equivalent (checked on api.iconify.design, 2026-12-06)
-- to the coloured logos set; others stay as they are.
UPDATE topics SET icon = m.coloured
FROM (VALUES
    ('simple-icons:auth0', 'logos:auth0-icon'),
    ('simple-icons:codefactor', 'logos:codefactor'),
    ('simple-icons:docker', 'logos:docker-icon'),
    ('simple-icons:git', 'logos:git-icon'),
    ('simple-icons:githubactions', 'logos:github-actions'),
    ('simple-icons:grafana', 'logos:grafana'),
    ('simple-icons:html5', 'logos:html-5'),
    ('simple-icons:huggingface', 'logos:hugging-face-icon'),
    ('simple-icons:javascript', 'logos:javascript'),
    ('simple-icons:lighthouse', 'logos:lighthouse'),
    ('simple-icons:linux', 'logos:linux-tux'),
    ('simple-icons:nextdotjs', 'logos:nextjs-icon'),
    ('simple-icons:nodedotjs', 'logos:nodejs-icon'),
    ('simple-icons:openapiinitiative', 'logos:openapi-icon'),
    ('simple-icons:openjdk', 'logos:java'),
    ('simple-icons:postgresql', 'logos:postgresql'),
    ('simple-icons:python', 'logos:python'),
    ('simple-icons:react', 'logos:react'),
    ('simple-icons:redis', 'logos:redis'),
    ('simple-icons:typescript', 'logos:typescript-icon'),
    ('simple-icons:vitest', 'logos:vitest'),
    ('simple-icons:springboot', 'logos:spring-icon')
) AS m(stored, coloured)
WHERE topics.icon = m.stored;
