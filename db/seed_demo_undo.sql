-- Removes everything seed_demo.sql added (seeded patients and all their rows, seeded requests and notifications).
do $$
declare
  ids uuid[] := array(select md5('dentia-seed-' || g)::uuid from generate_series(1, 24) g);
begin
  -- signed reports and prescriptions are locked by triggers: unlock only for this cleanup
  alter table reports disable trigger reports_lock;
  alter table prescriptions disable trigger prescriptions_lock;
  delete from reports where patient_id = any(ids);
  delete from prescriptions where patient_id = any(ids);
  alter table reports enable trigger reports_lock;
  alter table prescriptions enable trigger prescriptions_lock;

  delete from appointments where patient_id = any(ids);
  delete from patients where id = any(ids);

  delete from booking_requests where (first_name, last_name) in (
    ('Malek','Mabrouk'),('Nada','Hammami'),('Skander','Chebbi'),('Emna','Lahmar'),('Ahmed','Karray'),
    ('Lina','Ouertani'),('Rayen','Sassi'),('Chaima','Nasri'),('Ali','Mzoughi'),('Takwa','Bouzid'));

  delete from notifications where kind in ('appointment','analysis_ready','system') and title in
    ('Nouvelle demande de rendez-vous','Analyse IA prête','Rappels envoyés');
end $$;
