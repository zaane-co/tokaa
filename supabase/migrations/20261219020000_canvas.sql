-- Where each step sits on the visual flow canvas ({x, y}); null = auto layout.
alter table public.flow_steps add column canvas_position jsonb;
