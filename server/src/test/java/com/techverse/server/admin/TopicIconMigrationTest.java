package com.techverse.server.admin;

import static org.assertj.core.api.Assertions.*;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.*;
import org.testcontainers.utility.DockerImageName;

/** Plain Flyway against a real empty PostgreSQL: no Spring context. */
@Testcontainers
class TopicIconMigrationTest {
    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine"));

    static Flyway flyway(String target) {
        var config = Flyway.configure()
                .dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
                .schemas("techverse").defaultSchema("techverse").createSchemas(true)
                .locations("classpath:db/migration");
        return (target == null ? config : config.target(target)).load();
    }

    @Test
    void prefixesStoredSlugsAndOnlyAcceptsIconifyIds() {
        flyway("23").migrate();
        String url = postgres.getJdbcUrl();
        var jdbc = new JdbcTemplate(new DriverManagerDataSource(
                url + (url.contains("?") ? "&" : "?") + "currentSchema=techverse,public", postgres.getUsername(), postgres.getPassword()));
        jdbc.update("INSERT INTO topics(name, icon) VALUES ('Docker', 'docker'), ('Java', 'openjdk'), ('LeetCode', 'leetcode'), ('Plain', NULL)");
        String icon = "SELECT icon FROM topics WHERE name=?";

        flyway("24").migrate();
        assertThat(jdbc.queryForObject(icon, String.class, "Docker")).isEqualTo("simple-icons:docker");
        jdbc.update("INSERT INTO topics(name, icon) VALUES ('Picked', 'devicon:docker')");

        // V25: known monochrome simple-icons become the coloured logos set; unknown ones and admin picks stay.
        flyway(null).migrate();
        assertThat(jdbc.queryForObject(icon, String.class, "Docker")).isEqualTo("logos:docker-icon");
        assertThat(jdbc.queryForObject(icon, String.class, "Java")).isEqualTo("logos:java");
        assertThat(jdbc.queryForObject(icon, String.class, "LeetCode")).isEqualTo("simple-icons:leetcode");
        assertThat(jdbc.queryForObject(icon, String.class, "Picked")).isEqualTo("devicon:docker");
        assertThat(jdbc.queryForObject(icon, String.class, "Plain")).isNull();
        String insert = "INSERT INTO topics(name, icon) VALUES (?, ?)";
        assertThat(jdbc.update(insert, "Kotlin", "logos:kotlin-icon")).isEqualTo(1);
        assertThat(jdbc.update(insert, "Layers", "lucide:layers-" + "a".repeat(80))).isEqualTo(1);
        for (String bad : new String[] {"docker", "mdi:x", "logos:Java", "logos:java-", "logos:", "devicon:spring--boot"}) {
            assertThatThrownBy(() -> jdbc.update(insert, "Bad " + bad, bad)).as(bad).hasMessageContaining("topics_icon_check");
        }
        assertThatThrownBy(() -> jdbc.update(insert, "Long", "logos:" + "a".repeat(95))).hasMessageContaining("varying(100)");
    }
}
