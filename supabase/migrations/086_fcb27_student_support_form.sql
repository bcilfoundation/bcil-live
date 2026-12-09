-- 086: FCB 2027 Student Support (needy student) application. Built CLOSED: Solomon decides whether to run it,
-- then opens it from Admin -> FCB 2027 (or: update forms set is_open = true where slug = 'fcb27-student-support').
-- Marked sensitive, so answers are only visible to admins. Safe to run more than once.
insert into public.forms (slug, title, subtitle, description, sensitive, is_open, fields)
values ($q$fcb27-student-support$q$, $q$FCB 2027 Student Support Application$q$, $q$Support for a student in need · presented at Finding Campus Balance 2027$q$,
$q$BCIL Foundation will support a student facing financial hardship at Finding Campus Balance 2027 (Saturday 23 January 2027). Tell us about your situation and how support would help your studies. Applications are reviewed in confidence by a small BCIL Foundation committee, and shortlisted applicants may be contacted for a short conversation.$q$,
true, false,
$j$[
 {"key": "full_name", "label": "Full (official) name", "type": "text", "required": true},
 {"key": "phone", "label": "Phone / WhatsApp number", "type": "tel", "required": true},
 {"key": "email", "label": "Email address", "type": "email", "required": true},
 {"key": "student_id", "label": "Student ID number", "type": "text", "required": true},
 {"key": "level", "label": "Current level", "type": "select", "options": ["100", "200", "300", "400", "Postgraduate", "Other"], "required": true},
 {"key": "programme", "label": "Programme of study", "type": "text", "required": true},
 {"key": "hall", "label": "Hall or hostel", "type": "text"},
 {"key": "s_need", "type": "section", "label": "Your situation"},
 {"key": "situation", "label": "Briefly describe your financial situation and the challenges it creates for your studies.", "type": "textarea", "required": true},
 {"key": "support_needed", "label": "What kind of support would help you most?", "type": "checkbox", "required": true, "options": ["School fees", "Accommodation", "Feeding", "Books and learning materials", "A laptop or device", "Other"]},
 {"key": "has_laptop", "label": "Do you have your own laptop or computer?", "type": "radio", "options": ["Yes", "No", "I share one"], "required": true},
 {"key": "other_support", "label": "Are you currently receiving any scholarship or financial support?", "type": "radio", "options": ["Yes", "No"], "required": true},
 {"key": "impact", "label": "How would this support change your studies or your plans?", "type": "textarea", "required": true},
 {"key": "s_ref", "type": "section", "label": "Reference"},
 {"key": "referee", "label": "Name and phone of someone who can confirm your situation (lecturer, hall tutor, association president, pastor)", "type": "text", "required": true},
 {"key": "attending", "label": "Will you attend FCB 2027 in person on 23 January?", "type": "radio", "options": ["Yes", "No"], "required": true},
 {"key": "declaration", "label": "I confirm that the information I have given is true.", "type": "checkbox", "options": ["I confirm"], "required": true}
]$j$::jsonb)
on conflict (slug) do update set title = excluded.title, subtitle = excluded.subtitle, description = excluded.description, sensitive = excluded.sensitive, fields = excluded.fields;
select 'FCB 2027 student support form = ready (closed)' as status;
