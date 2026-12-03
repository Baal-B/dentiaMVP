-- =====================================================================================
-- DentIA: realistic practice history for the presentation (synthetic patients only).
-- Run ONCE in the Supabase SQL Editor. Undo everything with seed_demo_undo.sql.
--
-- * Targets the doctor whose profile full_name is 'Abdellah Rzig' (change v_name below if needed).
-- * Every seeded patient has a fixed id (md5 of 'dentia-seed-<n>'), so the undo script finds them all.
-- * Patients get NO email: the n8n reminder workflow only emails patients who have one.
-- * Scheduled appointments never overlap existing ones (the table forbids it, and we skip taken slots).
-- =====================================================================================
do $$
declare
  v_name text := 'Abdellah Rzig';
  doc uuid;
  sid uuid;
  pid uuid;
  d date;
  wk int;
  slot int;
  n int;
  i int;
  starts timestamptz;
  st text;
  today date := (now() at time zone 'Africa/Tunis')::date;
  first_names text[] := array['Amira','Mohamed','Yasmine','Karim','Salma','Hichem','Rania','Walid','Ines','Sami',
                               'Nour','Leila','Mariem','Aymen','Ons','Bilel','Asma','Fares','Hela','Omar',
                               'Sirine','Anis','Dorra','Mehdi'];
  last_names  text[] := array['Ben Salah','Trabelsi','Gharbi','Jebali','Bouazizi','Mansouri','Chaabane','Hamdi',
                               'Khelifi','Ayari','Haddad','Saidi','Zouari','Ferchichi','Masmoudi','Dridi','Jlassi',
                               'Belhadj','Tlili','Kammoun','Baccouche','Riahi','Sfar','Gabsi'];
  sexes text[] := array['F','M','F','M','F','M','F','M','F','M','F','F','F','M','F','M','F','M','F','M','F','M','F','M'];
  histories text[] := array['', 'Allergie à la pénicilline.', '', 'Diabète de type 2, sous metformine.', '',
                             'Hypertension artérielle traitée.', '', '', 'Asthme léger.', '',
                             'Intolérance aux AINS.', '', 'Grossesse en cours (2e trimestre).', '', '',
                             'Anticoagulant (apixaban).', '', '', '', 'Porteur de prothèse valvulaire.', '', '', '', ''];
  reasons text[] := array['Contrôle annuel','Détartrage','Carie molaire','Douleur dentaire','Pose de couronne',
                           'Traitement de canal','Suivi implant','Consultation orthodontie','Extraction dent de sagesse',
                           'Blanchiment','Contrôle post-opératoire','Sensibilité au froid','Gingivite','Bilan radiographique'];
  slots time[] := array['09:00','09:45','10:30','11:15','12:00','14:00','14:45','15:30','16:15','17:00'];
begin
  select id into doc from profiles where full_name = v_name and role in ('doctor','admin') limit 1;
  if doc is null then raise exception 'Doctor % not found in profiles', v_name; end if;
  if exists (select 1 from patients where id = md5('dentia-seed-1')::uuid) then
    raise notice 'Demo data already present: nothing done.';
    return;
  end if;

  -- ---------- 24 patients ----------
  for i in 1..24 loop
    pid := md5('dentia-seed-' || i)::uuid;
    insert into patients (id, doctor_id, first_name, last_name, birth_date, sex, phone, email, medical_history, is_synthetic, created_at)
    values (pid, doc, first_names[i], last_names[i],
            date '1958-01-01' + ((i * 977) % 20000),
            sexes[i],
            '+216 ' || (20 + (i % 8))::text || ' ' || lpad(((i * 7919) % 1000)::text, 3, '0') || ' ' || lpad(((i * 104729) % 1000)::text, 3, '0'),
            null, histories[i], true,
            now() - ((200 - i * 6) || ' days')::interval)
    on conflict (id) do nothing;
  end loop;

  -- ---------- appointments: 8 weeks back, this week, 3 weeks ahead (Mon-Sat) ----------
  for wk in -8..3 loop
    for n in 0..5 loop
      d := date_trunc('week', today)::date + wk * 7 + n;
      for slot in 1..array_length(slots, 1) loop
        -- fill ~60% of slots, deterministic so re-running gives the same agenda
        continue when ((extract(doy from d)::int * 31 + slot * 17) % 10) >= 6;
        continue when n = 5 and slot > 5;                       -- Saturday: mornings only
        starts := ((d + slots[slot]) at time zone 'Africa/Tunis');
        pid := md5('dentia-seed-' || (1 + ((extract(doy from d)::int * 7 + slot * 5) % 24)))::uuid;

        if starts + interval '40 minutes' < now() then
          st := case when ((extract(doy from d)::int + slot) % 13) = 0 then 'no_show'
                     when ((extract(doy from d)::int + slot) % 11) = 0 then 'cancelled'
                     else 'completed' end;
        else
          st := 'scheduled';
        end if;

        continue when st = 'scheduled' and exists (
          select 1 from appointments a
          where a.doctor_id = doc and a.status = 'scheduled'
            and tstzrange(a.starts_at, a.ends_at) && tstzrange(starts, starts + interval '40 minutes'));

        insert into appointments (doctor_id, patient_id, starts_at, ends_at, status, reason, created_at)
        values (doc, pid, starts, starts + interval '40 minutes', st,
                reasons[1 + ((extract(doy from d)::int + slot * 3) % array_length(reasons, 1))],
                starts - interval '9 days');
      end loop;
    end loop;
  end loop;

  -- ---------- signed and draft reports ----------
  for i in 1..8 loop
    pid := md5('dentia-seed-' || (i * 3 % 24 + 1))::uuid;
    insert into reports (doctor_id, patient_id, title, content, citations, status, signed_at, created_at, updated_at)
    values (doc, pid,
      'Rapport radiologique — ' || last_names[i * 3 % 24 + 1] || ' ' || first_names[i * 3 % 24 + 1],
      jsonb_build_object(
        'meta', jsonb_build_object('generated_at', now() - (i * 6 || ' days')::interval, 'mock_vision', false,
                                   'mock_sources', false, 'vision_model', 'dentex-yolo', 'signed_by', v_name),
        'motif', (array['Douleur molaire inférieure droite depuis 5 jours','Bilan avant traitement orthodontique',
                        'Sensibilité au chaud et au froid','Contrôle annuel avec radiographie panoramique',
                        'Gonflement gingival en regard de la 36','Suivi après traitement endodontique',
                        'Dent de sagesse douloureuse','Bilan pré-implantaire'])[i],
        'radiograph', jsonb_build_object('kind', 'panoramic', 'taken_at', (today - i * 6)::text),
        'findings', (array[
          '[{"id":1,"label":"Caries","confidence":0.88,"depth":"possibly deep","tooth_fdi":46}]',
          '[{"id":1,"label":"Impacted","confidence":0.93,"depth":null,"tooth_fdi":38},{"id":2,"label":"Impacted","confidence":0.9,"depth":null,"tooth_fdi":48}]',
          '[{"id":1,"label":"Caries","confidence":0.81,"depth":null,"tooth_fdi":26},{"id":2,"label":"Caries","confidence":0.74,"depth":null,"tooth_fdi":15}]',
          '[]',
          '[{"id":1,"label":"Periapical Lesion","confidence":0.79,"depth":null,"tooth_fdi":36}]',
          '[{"id":1,"label":"Periapical Lesion","confidence":0.66,"depth":null,"tooth_fdi":21}]',
          '[{"id":1,"label":"Impacted","confidence":0.95,"depth":null,"tooth_fdi":18}]',
          '[{"id":1,"label":"Caries","confidence":0.84,"depth":"possibly deep","tooth_fdi":37}]'])[i]::jsonb,
        'rejected_count', i % 2,
        'observations', (array[
          'Lésion carieuse profonde sur la face occlusale de la 46, proche de la chambre pulpaire. Pas de lésion péri-apicale visible.',
          'Dents de sagesse inférieures incluses (38, 48) en position mésio-angulée. Rapport étroit avec le canal mandibulaire à confirmer.',
          'Caries débutantes sur 26 et 15. Parodonte sans perte osseuse notable.',
          'Pas d''anomalie radiologique décelée. Bonne hygiène bucco-dentaire.',
          'Image radio-claire péri-apicale sur la 36, compatible avec une lésion d''origine endodontique.',
          'Persistance d''une petite image péri-apicale sur la 21 traitée, en régression par rapport au cliché précédent.',
          'Dent 18 incluse, sans signe infectieux associé.',
          'Carie profonde distale de la 37 avec sensibilité clinique.'])[i],
        'differential', (array['Pulpite réversible / irréversible à évaluer','Inclusion simple, péricoronarite à surveiller',
                               'Caries amélaires et dentinaires débutantes','—','Parodontite apicale chronique',
                               'Cicatrisation en cours','Inclusion asymptomatique','Pulpite réversible'])[i],
        'plan', (array['Tests de vitalité puis restauration composite ou traitement endodontique selon le résultat.',
                       'Avis chirurgical, CBCT avant extraction des 38 et 48.',
                       'Restaurations composites 26 et 15, renforcement de l''hygiène, fluor.',
                       'Contrôle dans 12 mois.',
                       'Traitement endodontique de la 36, puis couronne.',
                       'Contrôle radiographique à 6 mois.',
                       'Surveillance clinique et radiographique annuelle.',
                       'Restauration composite de la 37 après curetage.'])[i]),
      '[]'::jsonb,
      case when i <= 6 then 'signed' else 'draft' end,
      case when i <= 6 then now() - (i * 6 || ' days')::interval else null end,
      now() - (i * 6 + 1 || ' days')::interval,
      now() - (i * 6 || ' days')::interval);
  end loop;

  -- ---------- prescriptions ----------
  for i in 1..10 loop
    pid := md5('dentia-seed-' || (i * 5 % 24 + 1))::uuid;
    insert into prescriptions (doctor_id, patient_id, content, status, signed_at, created_at, updated_at)
    values (doc, pid,
      (array[
        '{"lines":[{"name":"Amoxicilline 1 g","form":"comprimé","ingredients":"amoxicilline","posology":"1 comprimé matin et soir","duration":"7 jours","note":""},{"name":"Paracétamol 1 g","form":"comprimé","ingredients":"paracétamol","posology":"1 comprimé toutes les 6 heures si douleur","duration":"5 jours","note":"Ne pas dépasser 4 g par jour"}],"notes":""}',
        '{"lines":[{"name":"Chlorhexidine 0,12 %","form":"bain de bouche","ingredients":"chlorhexidine","posology":"Rincer 1 minute, 2 fois par jour","duration":"10 jours","note":""}],"notes":"Ne pas manger ni boire dans les 30 minutes suivant le rinçage."}',
        '{"lines":[{"name":"Ibuprofène 400 mg","form":"comprimé","ingredients":"ibuprofène","posology":"1 comprimé 3 fois par jour au cours des repas","duration":"3 jours","note":""}],"notes":""}',
        '{"lines":[{"name":"Paracétamol 1 g","form":"comprimé","ingredients":"paracétamol","posology":"1 comprimé toutes les 6 heures si douleur","duration":"3 jours","note":""},{"name":"Chlorhexidine 0,12 %","form":"bain de bouche","ingredients":"chlorhexidine","posology":"2 fois par jour","duration":"7 jours","note":""}],"notes":"Application de froid sur la joue les premières 24 heures."}',
        '{"lines":[{"name":"Fluorure de sodium 5 %","form":"dentifrice","ingredients":"fluorure de sodium","posology":"Brossage le soir","duration":"3 mois","note":""}],"notes":""}'
      ])[1 + i % 5]::jsonb,
      case when i <= 8 then 'signed' else 'draft' end,
      case when i <= 8 then now() - (i * 5 || ' days')::interval else null end,
      now() - (i * 5 || ' days')::interval,
      now() - (i * 5 || ' days')::interval);
  end loop;

  -- ---------- booking requests from the public page ----------
  for i in 1..10 loop
    insert into booking_requests (doctor_id, first_name, last_name, phone, preferred_date, preferred_slot, note, status, decided_at, created_at)
    values (doc,
      (array['Malek','Nada','Skander','Emna','Ahmed','Lina','Rayen','Chaima','Ali','Takwa'])[i],
      (array['Mabrouk','Hammami','Chebbi','Lahmar','Karray','Ouertani','Sassi','Nasri','Mzoughi','Bouzid'])[i],
      '+216 9' || i || ' ' || lpad((i * 137 % 1000)::text, 3, '0') || ' ' || lpad((i * 291 % 1000)::text, 3, '0'),
      today + (i % 9) + 1,
      (array['morning','afternoon','any'])[1 + i % 3],
      (array['Contrôle','Douleur dent du fond','Détartrage','Dent cassée','Contrôle enfant','Blanchiment','Saignement des gencives','Appareil dentaire','Sensibilité','Contrôle'])[i],
      case when i <= 4 then 'pending' when i <= 8 then 'confirmed' else 'declined' end,
      case when i <= 4 then null else now() - (i * 5 || ' hours')::interval end,
      now() - (i * 7 || ' hours')::interval);
  end loop;

  -- ---------- a few practice notifications (besides the article alerts) ----------
  insert into notifications (user_id, kind, title, body, created_at) values
    (doc, 'appointment', 'Nouvelle demande de rendez-vous', 'Malek Mabrouk souhaite un rendez-vous : contrôle.', now() - interval '7 hours'),
    (doc, 'appointment', 'Nouvelle demande de rendez-vous', 'Nada Hammami souhaite un rendez-vous : douleur dent du fond.', now() - interval '14 hours'),
    (doc, 'analysis_ready', 'Analyse IA prête', 'Une radiographie panoramique attend votre validation.', now() - interval '1 day 3 hours'),
    (doc, 'system', 'Rappels envoyés', 'Les rappels de rendez-vous de demain ont été envoyés aux patients.', now() - interval '2 days');
end $$;
