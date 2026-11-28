CREATE TABLE IF NOT EXISTS artifacts (
  hash VARCHAR(66) PRIMARY KEY,
  json JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tasks (
  task_id BIGINT PRIMARY KEY,
  client VARCHAR(42) NOT NULL,
  validator VARCHAR(42) NOT NULL,
  agent_id BIGINT NOT NULL,
  amount NUMERIC NOT NULL,
  deadline BIGINT NOT NULL,
  pass_score INT NOT NULL,
  status VARCHAR(20) NOT NULL,
  spec_uri TEXT NOT NULL,
  spec_hash VARCHAR(66) NOT NULL,
  result_uri TEXT,
  request_hash VARCHAR(66),
  via_x402 BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS task_events (
  id SERIAL PRIMARY KEY,
  task_id BIGINT NOT NULL,
  event_name VARCHAR(50) NOT NULL,
  block_number BIGINT NOT NULL,
  tx_hash VARCHAR(66) NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS agents (
  agent_id BIGINT PRIMARY KEY,
  slug VARCHAR(50) NOT NULL,
  name TEXT NOT NULL,
  wallet VARCHAR(42) NOT NULL,
  verified_score INT DEFAULT 0,
  raw_feedback_count INT DEFAULT 0,
  tasks_passed INT DEFAULT 0,
  tasks_failed INT DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS indexer_state (
  key VARCHAR(50) PRIMARY KEY,
  last_block BIGINT NOT NULL
);

