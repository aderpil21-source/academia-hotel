CREATE TABLE admin_password_budget (id INTEGER PRIMARY KEY CHECK(id=1), window_id INTEGER NOT NULL, attempts INTEGER NOT NULL CHECK(attempts BETWEEN 0 AND 10));
