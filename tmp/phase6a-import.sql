-- Phase 6A CRM import into yaglob-demo-crm
-- content_hash=8e85c7c480f1ba2700371dff1162d83b4dc81e99ebc09dc0b9d2c7a1d91f955f
BEGIN;

INSERT INTO public.data_import_batches (
  organization_id, source_kind, entity, content_hash, record_count, status, notes, applied_at
)
VALUES (
  '11111111-1111-4111-8111-111111111101',
  'localstorage-export',
  'bundle',
  '8e85c7c480f1ba2700371dff1162d83b4dc81e99ebc09dc0b9d2c7a1d91f955f',
  57,
  'applied',
  'Phase 6A CRM import from browser export; accounts promoted to customers; ERP deferred',
  timezone('utc', now())
)
ON CONFLICT (organization_id, source_kind, entity, content_hash) DO NOTHING;

INSERT INTO public.customers (
  id, organization_id, legacy_id, name, company, phone, whatsapp_number, email,
  business_total, outstanding, status, industry, deals_count, owner_name,
  created_on_label, billing_address, shipping_address, gstin, notes
) VALUES
('0ca950cc-d8bb-4996-9db0-878ee5ce9604', '11111111-1111-4111-8111-111111111101', 'c-1795779471555', 'kumar', 'ABC Traders', '08961167227', '08961167227', 'jeeva@yaglob.com', 100000, 0, 'Active', 'Services', 1, 'Jane Mitchell', '27 Nov 2026', '8, Residency Road, Bengaluru, Karnataka 560025', 'Same as billing address', '8765433212345567788', 'test'),
('680552e2-7c13-4ba3-9fb0-7f548ecf36aa', '11111111-1111-4111-8111-111111111101', 'c1', 'Meera Shah', 'Fieldwork Labs', '+91 98201 33561', '+91 98201 33561', 'meera@fieldwork.io', 92000, 92000, 'Active', 'Services', 1, 'Jane Mitchell', '2 Dec 2026', '12, Maker Chambers, Mumbai, Maharashtra 400021', 'Unit 4, MIDC Andheri East, Mumbai 400093', '27AABCF1234K1Z5', 'Prefers invoices by email. Net 30 terms.'),
('6705514f-7da6-4ca3-9177-4dc171a03d19', '11111111-1111-4111-8111-111111111101', 'c2', 'Nikhil Batra', 'Northstar Studio', '+91 98765 41028', '+91 98765 41028', 'finance@northstar.co', 223580, 0, 'Active', 'Retail', 1, 'Sam Rivera', '28 Nov 2026', '8, Residency Road, Bengaluru, Karnataka 560025', 'Same as billing address', '29AABCN7821R1Z2', 'Long-term creative partner since 2024.'),
('66054fbc-7f39-4da3-9012-392127d05d84', '11111111-1111-4111-8111-111111111101', 'c3', 'Ananya Rao', 'Monsoon Goods', '+91 98450 82193', '+91 98450 82193', 'accounts@monsoon.goods', 74600, 74600, 'Active', 'Retail', 1, 'Priya Nair', '22 Nov 2026', '56, Linking Road, Bandra West, Mumbai 400050', 'Warehouse 2, Bhiwandi, Maharashtra 421302', '27AANCM2481H1Z9', 'Send a statement of account each month.'),
('65054e29-80cc-4ea3-a7a9-ebfbd5e0bd43', '11111111-1111-4111-8111-111111111101', 'c4', 'Kabir Desai', 'Orbit Health', '+91 98204 53180', '+91 98204 53180', 'billing@orbit.health', 54000, 54000, 'Active', 'Healthcare', 1, 'Jane Mitchell', '18 Nov 2026', '204, Koramangala, Bengaluru, Karnataka 560034', 'Same as billing address', '29AABCO1147P1Z6', 'Primary contact for all four clinics.'),
('64054c96-825f-4fa3-bc44-c544dd2ce5ee', '11111111-1111-4111-8111-111111111101', 'c5', 'Riya Sen', 'Paper & Pine', '+91 98300 44123', '+91 98300 44123', 'accounts@paperandpine.in', 58000, 58000, 'Inactive', 'Manufacturing', 1, 'Sam Rivera', '12 Nov 2026', '14, Park Street, Kolkata, West Bengal 700016', '14, Park Street, Kolkata, West Bengal 700016', '19AAPPS6502C1Z0', 'New account, onboarding in progress.'),
('63054b03-83f2-40a3-8e0b-e988bdce4c3d', '11111111-1111-4111-8111-111111111101', 'c6', 'Arjun Menon', 'Sunday Market', '+91 98401 71052', '+91 98401 71052', 'finance@sunday.market', 86000, 0, 'Blocked', 'Retail', 1, 'Priya Nair', '4 Nov 2026', '21, Adyar, Chennai, Tamil Nadu 600020', 'Same as billing address', '33AAVCS7012B1Z2', 'Paid in full for December invoice.'),
('62054970-8585-41a3-a066-897c1b6bac18', '11111111-1111-4111-8111-111111111101', 'c7', 'Priya Kapoor', 'StyleHub Retail', '+91 98100 22110', '+91 98100 22110', 'accounts@stylehub.in', 85000, 0, 'Active', 'Retail', 1, 'Jane Mitchell', '1 Dec 2026', '44, Connaught Place, New Delhi, Delhi 110001', 'Same as billing address', '07AABCS9912L1Z3', 'Retail chain HQ.'),
('7105610d-8718-42a3-b85d-4f1640240e37', '11111111-1111-4111-8111-111111111101', 'c8', 'Vikram Joshi', 'Nova Apparel', '+91 98220 33445', '+91 98220 33445', 'finance@novaapparel.co', 142000, 142000, 'Active', 'Retail', 1, 'Sam Rivera', '30 Nov 2026', '9, SG Highway, Ahmedabad, Gujarat 380015', 'Same as billing address', '24AABCN4410M1Z8', 'Awaiting first payment.'),
('70055f7a-88ab-43a3-80c8-e0dfc725c1b2', '11111111-1111-4111-8111-111111111101', 'c9', 'Sneha Iyer', 'BrightPath Soft', '+91 98860 11223', '+91 98860 11223', 'ap@brightpath.soft', 210000, 210000, 'Active', 'Services', 1, 'Priya Nair', '29 Nov 2026', '3, Hitech City, Hyderabad, Telangana 500081', 'Same as billing address', '36AABCB2201P1Z4', 'Enterprise SaaS account.'),
('92616096-6b19-455c-884a-cbd512fe0682', '11111111-1111-4111-8111-111111111101', 'c10', 'Rahul Verma', 'UrbanMart', '+91 98711 55667', '+91 98711 55667', 'billing@urbanmart.in', 64000, 0, 'Active', 'Retail', 1, 'Jane Mitchell', '28 Nov 2026', '18, MG Road, Pune, Maharashtra 411001', 'Same as billing address', '27AABCU8832Q1Z1', 'Paid.'),
('93616229-6986-445c-98cd-fc74dd1a0c07', '11111111-1111-4111-8111-111111111101', 'c11', 'Neha Kulkarni', 'Finora Bank', '+91 99000 77889', '+91 99000 77889', 'vendor@finora.bank', 186000, 186000, 'Active', 'Services', 1, 'Sam Rivera', '27 Nov 2026', 'Finora Tower, BKC, Mumbai, Maharashtra 400051', 'Same as billing address', '27AABCF7788R1Z6', 'Bank vendor onboarding.'),
('90615d70-67f3-435c-96e0-0c65ec67593c', '11111111-1111-4111-8111-111111111101', 'c12', 'Dev Malhotra', 'Brightside Works', '+91 98111 29047', '+91 98111 29047', 'dev@brightside.works', 99000, 99000, 'Active', 'Services', 1, 'Jane Mitchell', '26 Nov 2026', '7, Cyber Hub, Gurugram, Haryana 122002', 'Same as billing address', '06AABCB5512S1Z9', 'Annual retainer pending.'),
('91615f03-6660-425c-9e8b-df536c766d71', '11111111-1111-4111-8111-111111111101', 'c13', 'Ishita Nair', 'Common Thread', '+91 97412 26719', '+91 97412 26719', 'ishita@commonthread.in', 112000, 0, 'Active', 'Services', 1, 'Priya Nair', '25 Nov 2026', '22, Indiranagar, Bengaluru, Karnataka 560038', 'Same as billing address', '29AABCC3399T1Z2', 'Paid.'),
('966166e2-7165-495c-bf06-8fa6d3814a46', '11111111-1111-4111-8111-111111111101', 'c14', 'Rohan Kapoor', 'Cedar & Co.', '+91 99870 14452', '+91 99870 14452', 'rohan@cedar.co', 47000, 47000, 'Active', 'Retail', 2, 'Sam Rivera', '24 Nov 2026', '5, Koregaon Park, Pune, Maharashtra 411001', 'Same as billing address', '27AABCC4477U1Z5', 'Overdue follow-up.'),
('ca92c78f-95b0-413d-aec7-e12e012da68d', '11111111-1111-4111-8111-111111111101', 'account-1', 'Ritika Malhotra', 'Prism Retail Co.', '+91 98765 42001', '+91 98765 42001', 'ritika@prismretail.example.com', 0, 0, 'Active', 'Retail', 1, 'Rohan Shah', '', 'Mumbai', '', '', 'Promoted from workspace account account-1; primary contact contact-1 (Head of Operations).'),
('cb92c922-9a69-443d-8bca-9265d1e1aebe', '11111111-1111-4111-8111-111111111101', 'account-2', 'Dev Menon', 'Coastal Living', '+91 98765 42002', '+91 98765 42002', 'dev@coastalliving.example.com', 0, 0, 'Active', 'Home & lifestyle', 1, 'Neha Kapoor', '', 'Kochi', '', '', 'Promoted from workspace account account-2; primary contact contact-2 (Managing Director).'),
('cc92cab5-98d6-433d-9be1-6600061e2793', '11111111-1111-4111-8111-111111111101', 'account-3', 'Isha Kulkarni', 'Aster Wellness', '+91 98765 42003', '+91 98765 42003', 'isha@asterwellness.example.com', 0, 0, 'Active', 'Healthcare', 1, 'Mira Desai', '', 'Bengaluru', '', '', 'Promoted from workspace account account-3; primary contact contact-3 (Finance Lead).'),
('c592bfb0-9d8f-463d-9f2c-c4abeb1e69d4', '11111111-1111-4111-8111-111111111101', 'account-4', 'Nikhil Shah', 'Meridian Foods', '+91 98765 42004', '+91 98765 42004', 'nikhil@meridianfoods.example.com', 0, 0, 'Active', 'Food & beverage', 1, 'Rohan Shah', '', 'Ahmedabad', '', '', 'Promoted from workspace account account-4; primary contact contact-4 (Commercial Director).'),
('c692c143-9bfc-453d-bb6b-f598a6556aa9', '11111111-1111-4111-8111-111111111101', 'account-5', 'Meera Joseph', 'Nimbus Learning', '+91 98765 42005', '+91 98765 42005', 'meera@nimbuslearning.example.com', 0, 0, 'Active', 'Education', 1, 'Neha Kapoor', '', 'Pune', '', '', 'Promoted from workspace account account-5; primary contact contact-5 (Founder).')
ON CONFLICT (organization_id, legacy_id) DO NOTHING;

INSERT INTO public.leads (
  id, organization_id, legacy_id, name, company, phone, email, source, status, value,
  next_follow_up_label, notes, owner_name, created_on_label, converted_customer_id
) VALUES
('59c9d08c-5841-4da2-9eea-d5d9ae089bac', '11111111-1111-4111-8111-111111111101', 'lead-1', 'Ananya Mehta', 'Prism Retail Co.', '+91 98765 41021', 'ananya@prismretail.example.com', 'Website', 'Qualified', 0, '', '', 'Rohan Shah', '', NULL),
('5cc9d545-5388-4aa2-a39d-8dc28e094077', '11111111-1111-4111-8111-111111111101', 'lead-2', 'Karan Iyer', 'Coastal Living', '+91 98765 41022', 'karan@coastalliving.example.com', 'Referral', 'Contacted', 0, '', '', 'Neha Kapoor', '', NULL),
('5bc9d3b2-551b-4ba2-89b8-329754767bf2', '11111111-1111-4111-8111-111111111101', 'lead-3', 'Diya Nair', 'Aster Wellness', '+91 98765 41023', 'diya@asterwellness.example.com', 'LinkedIn', 'New', 0, '', '', 'Rohan Shah', '', NULL),
('56c9cbd3-5cfa-40a2-a1eb-2bb7b56daba5', '11111111-1111-4111-8111-111111111101', 'lead-4', 'Arjun Patel', 'Meridian Foods', '+91 98765 41024', 'arjun@meridianfoods.example.com', 'Trade show', 'Qualified', 0, '', '', 'Mira Desai', '', NULL),
('55c9ca40-5e8d-41a2-953e-9e664e458e20', '11111111-1111-4111-8111-111111111101', 'lead-5', 'Sana Qureshi', 'Olive & Oak Studio', '+91 98765 41025', 'sana@oliveoak.example.com', 'Website', 'Unqualified', 0, '', '', 'Neha Kapoor', '', NULL),
('58c9cef9-59d4-4ea2-afc1-26fae8ba6ceb', '11111111-1111-4111-8111-111111111101', 'lead-6', 'Vikram Rao', 'Nimbus Learning', '+91 98765 41026', 'vikram@nimbuslearning.example.com', 'Referral', 'Contacted', 0, '', '', 'Mira Desai', '', NULL),
('57c9cd66-5b67-4fa2-9d1c-1b7854fa2476', '11111111-1111-4111-8111-111111111101', 'lead-7', 'Tara Bose', 'Northstar Labs', '+91 98765 41027', 'tara@northstarlabs.example.com', 'Campaign', 'New', 0, '', '', 'Rohan Shah', '', NULL),
('f5f9eb33-c23a-4b49-9bf3-782b5d53fc49', '11111111-1111-4111-8111-111111111101', 'lead-1795779438486', 'kumar', 'ABC Traders', '08961167227', 'jeeva@yaglob.com', 'Google Ads', 'Converted', 100000, '08 May, 2026', 'test', 'Jane Mitchell', '27 Nov 2026', '0ca950cc-d8bb-4996-9db0-878ee5ce9604'),
('27b2f623-8a52-4463-84ab-d5f5cbd9e6fd', '11111111-1111-4111-8111-111111111101', 'l1', 'Aarav Mehta', 'Northstar Studio', '+91 98765 41028', 'aarav@northstar.co', 'Website', 'Qualified', 185000, '28 Apr, 2026', 'Looking for a quarterly brand and web retainer.', 'Jane Mitchell', '2 Dec 2026', NULL),
('28b2f7b6-88bf-4363-ace4-fd2643f250ae', '11111111-1111-4111-8111-111111111101', 'l2', 'Mira Shah', 'Fieldwork Labs', '+91 98201 33561', 'mira@fieldwork.io', 'Referral', 'Contacted', 92000, '29 Apr, 2026', 'Asked for a proposal after the first call.', 'Sam Rivera', '1 Dec 2026', NULL),
('29b2f949-872c-4263-9ea9-3c423f209103', '11111111-1111-4111-8111-111111111101', 'l3', 'Rohan Kapoor', 'Cedar & Co.', '+91 99870 14452', 'rohan@cedar.co', 'Google Ads', 'New', 54000, '30 Apr, 2026', 'Interested in a product photography package.', 'Priya Nair', '30 Nov 2026', NULL),
('2ab2fadc-8599-4163-9a62-f1754b48bd44', '11111111-1111-4111-8111-111111111101', 'l4', 'Ananya Rao', 'Monsoon Goods', '+91 98450 82193', 'ananya@monsoon.goods', 'Social Media', 'Proposal', 246000, '02 May, 2026', 'Proposal shared; waiting on the operations lead.', 'Jane Mitchell', '28 Nov 2026', NULL),
('2bb2fc6f-8406-4063-aa97-2ecb04a4b8d9', '11111111-1111-4111-8111-111111111101', 'l5', 'Kabir Desai', 'Orbit Health', '+91 98204 53180', 'kabir@orbit.health', 'Referral', 'Qualified', 128000, '03 May, 2026', 'Three-location rollout planned for summer.', 'Sam Rivera', '26 Nov 2026', NULL),
('2cb2fe02-8273-4f63-bdd0-3080b247966a', '11111111-1111-4111-8111-111111111101', 'l6', 'Ishita Nair', 'Common Thread', '+91 97412 26719', 'ishita@commonthread.in', 'Website', 'Contacted', 76000, '04 May, 2026', 'Prefers a short discovery call in the afternoon.', 'Priya Nair', '24 Nov 2026', NULL),
('2db2ff95-80e0-4e63-b385-6bb11f0a836f', '11111111-1111-4111-8111-111111111101', 'l7', 'Dev Malhotra', 'Brightside Works', '+91 98111 29047', 'dev@brightside.works', 'Others', 'New', 68000, '05 May, 2026', 'Met at the Design Forward conference.', 'Jane Mitchell', '22 Nov 2026', NULL),
('2eb30128-987d-4d63-b72e-1fca3aab07a0', '11111111-1111-4111-8111-111111111101', 'l8', 'Tara Iyer', 'Sunday Market', '+91 98401 71052', 'tara@sunday.market', 'Google Ads', 'Converted', 112000, '—', 'Converted to a customer on 21 April.', 'Sam Rivera', '20 Nov 2026', '63054b03-83f2-40a3-8e0b-e988bdce4c3d')
ON CONFLICT (organization_id, legacy_id) DO NOTHING;

INSERT INTO public.deals (
  id, organization_id, legacy_id, name, customer_id, customer_name, value, stage,
  closing_date, closing_date_label, probability
) VALUES
('efeaef0c-a741-4b10-972a-1b5581d4186c', '11111111-1111-4111-8111-111111111101', 'deal-1', 'Retail operations suite', 'ca92c78f-95b0-413d-aec7-e12e012da68d', 'Prism Retail Co.', 840000, 'Proposal', '2026-12-18', '2026-12-18', 0),
('f2eaf3c5-a288-4810-851d-91bb1c48f737', '11111111-1111-4111-8111-111111111101', 'deal-2', 'Coastal expansion plan', 'cb92c922-9a69-443d-8bca-9265d1e1aebe', 'Coastal Living', 560000, 'Negotiation', '2026-12-08', '2026-12-08', 0),
('f1eaf232-a41b-4910-b8c8-da93a34aaab2', '11111111-1111-4111-8111-111111111101', 'deal-3', 'Wellness team package', 'cc92cab5-98d6-433d-9be1-6600061e2793', 'Aster Wellness', 320000, 'Qualification', '2027-01-12', '2027-01-12', 0),
('eceaea53-abfa-4e10-a60b-a54d04404765', '11111111-1111-4111-8111-111111111101', 'deal-4', 'Meridian supply portal', 'c592bfb0-9d8f-463d-9f2c-c4abeb1e69d4', 'Meridian Foods', 1250000, 'Proposal', '2027-01-25', '2027-01-25', 0),
('ebeae8c0-ad8d-4f10-b28e-9fcb81510be0', '11111111-1111-4111-8111-111111111101', 'deal-5', 'Learning platform renewal', 'c692c143-9bfc-453d-bb6b-f598a6556aa9', 'Nimbus Learning', 410000, 'Closed won', '2026-11-08', '2026-11-08', 0),
('ca3e9f71-6ccc-4f29-b245-4974401db957', '11111111-1111-4111-8111-111111111101', 'deal-1795779589586', 'test', '0ca950cc-d8bb-4996-9db0-878ee5ce9604', 'ABC Traders', 1000000, 'Won', '2026-05-31', '2026-05-31', 25),
('02459e6b-0d6a-40dd-a0f3-a7605722c415', '11111111-1111-4111-8111-111111111101', 'd1', 'Website Redesign', '62054970-8585-41a3-a066-897c1b6bac18', 'StyleHub Retail', 250000, 'New', '2026-05-25', '2026-05-25', 25),
('03459ffe-0bd7-4fdd-906c-f24764f34e66', '11111111-1111-4111-8111-111111111101', 'd2', 'Brand Identity Pack', '7105610d-8718-42a3-b85d-4f1640240e37', 'Nova Apparel', 180000, 'New', '2026-05-28', '2026-05-28', 20),
('0445a191-0a44-4edd-a141-49f94f86479b', '11111111-1111-4111-8111-111111111101', 'd3', 'CRM Onboarding', '70055f7a-88ab-43a3-80c8-e0dfc725c1b2', 'BrightPath Soft', 320000, 'New', '2026-06-02', '2026-06-02', 30),
('0545a324-08b1-4ddd-a3ca-ea977dd95d5c', '11111111-1111-4111-8111-111111111101', 'd4', 'SEO Growth Plan', '92616096-6b19-455c-884a-cbd512fe0682', 'UrbanMart', 145000, 'Contacted', '2026-05-22', '2026-05-22', 35),
('0645a4b7-071e-4cdd-a76f-dd1217352691', '11111111-1111-4111-8111-111111111101', 'd5', 'Mobile App UI', '93616229-6986-445c-98cd-fc74dd1a0c07', 'Finora Bank', 410000, 'Contacted', '2026-05-30', '2026-05-30', 40),
('0745a64a-058b-4bdd-a058-c9f7650482a2', '11111111-1111-4111-8111-111111111101', 'd6', 'Content Retainer', '680552e2-7c13-4ba3-9fb0-7f548ecf36aa', 'Fieldwork Labs', 92000, 'Contacted', '2026-05-18', '2026-05-18', 38),
('0845a7dd-03f8-4add-badd-a65b319af127', '11111111-1111-4111-8111-111111111101', 'd7', 'Product Launch Campaign', '66054fbc-7f39-4da3-9012-392127d05d84', 'Monsoon Goods', 246000, 'Qualified', '2026-05-20', '2026-05-20', 45),
('f9459040-0265-49dd-b6d6-d5ab4ced7ac8', '11111111-1111-4111-8111-111111111101', 'd8', 'Clinic Photography', '65054e29-80cc-4ea3-a7a9-ebfbd5e0bd43', 'Orbit Health', 128000, 'Qualified', '2026-05-26', '2026-05-26', 50),
('fa4591d3-00d2-48dd-aa5b-d340af452f2d', '11111111-1111-4111-8111-111111111101', 'd9', 'Q2 Ads Package', '966166e2-7165-495c-bf06-8fa6d3814a46', 'Cedar & Co.', 165000, 'Qualified', '2026-06-04', '2026-06-04', 48),
('ee984941-04ae-45fc-b569-188e86c80c33', '11111111-1111-4111-8111-111111111101', 'd10', 'Q2 Content Package', '6705514f-7da6-4ca3-9177-4dc171a03d19', 'Northstar Studio', 185000, 'Proposal', '2026-05-14', '2026-05-14', 60),
('ed9847ae-0641-46fc-b646-48df393ede5e', '11111111-1111-4111-8111-111111111101', 'd11', 'Customer Stories', '91615f03-6660-425c-9e8b-df536c766d71', 'Common Thread', 76000, 'Proposal', '2026-05-28', '2026-05-28', 55),
('ec98461b-0188-43fc-b823-2fc4555ccc2d', '11111111-1111-4111-8111-111111111101', 'd12', 'Brand Refresh', '64054c96-825f-4fa3-bc44-c544dd2ce5ee', 'Paper & Pine', 210000, 'Negotiation', '2026-05-08', '2026-05-08', 80),
('eb984488-031b-44fc-a8d8-5dfef30517c8', '11111111-1111-4111-8111-111111111101', 'd13', 'Retail Site Redesign', '63054b03-83f2-40a3-8e0b-e988bdce4c3d', 'Sunday Market', 112000, 'Negotiation', '2026-05-12', '2026-05-12', 75),
('f2984f8d-0afa-49fc-affd-232c66b1fe9f', '11111111-1111-4111-8111-111111111101', 'd14', 'Annual Retainer', '90615d70-67f3-435c-96e0-0c65ec67593c', 'Brightside Works', 360000, 'Won', '2026-04-18', '2026-04-18', 100),
('f1984dfa-0c8d-4afc-97fa-37683950129a', '11111111-1111-4111-8111-111111111101', 'd15', 'Spring Lookbook', '966166e2-7165-495c-bf06-8fa6d3814a46', 'Cedar & Co.', 54000, 'Lost', '2026-04-12', '2026-04-12', 0)
ON CONFLICT (organization_id, legacy_id) DO NOTHING;

INSERT INTO public.data_id_mappings (organization_id, entity, legacy_id, supabase_id)
VALUES
('11111111-1111-4111-8111-111111111101', 'customer', 'c-1795779471555', '0ca950cc-d8bb-4996-9db0-878ee5ce9604'),
('11111111-1111-4111-8111-111111111101', 'customer', 'c1', '680552e2-7c13-4ba3-9fb0-7f548ecf36aa'),
('11111111-1111-4111-8111-111111111101', 'customer', 'c2', '6705514f-7da6-4ca3-9177-4dc171a03d19'),
('11111111-1111-4111-8111-111111111101', 'customer', 'c3', '66054fbc-7f39-4da3-9012-392127d05d84'),
('11111111-1111-4111-8111-111111111101', 'customer', 'c4', '65054e29-80cc-4ea3-a7a9-ebfbd5e0bd43'),
('11111111-1111-4111-8111-111111111101', 'customer', 'c5', '64054c96-825f-4fa3-bc44-c544dd2ce5ee'),
('11111111-1111-4111-8111-111111111101', 'customer', 'c6', '63054b03-83f2-40a3-8e0b-e988bdce4c3d'),
('11111111-1111-4111-8111-111111111101', 'customer', 'c7', '62054970-8585-41a3-a066-897c1b6bac18'),
('11111111-1111-4111-8111-111111111101', 'customer', 'c8', '7105610d-8718-42a3-b85d-4f1640240e37'),
('11111111-1111-4111-8111-111111111101', 'customer', 'c9', '70055f7a-88ab-43a3-80c8-e0dfc725c1b2'),
('11111111-1111-4111-8111-111111111101', 'customer', 'c10', '92616096-6b19-455c-884a-cbd512fe0682'),
('11111111-1111-4111-8111-111111111101', 'customer', 'c11', '93616229-6986-445c-98cd-fc74dd1a0c07'),
('11111111-1111-4111-8111-111111111101', 'customer', 'c12', '90615d70-67f3-435c-96e0-0c65ec67593c'),
('11111111-1111-4111-8111-111111111101', 'customer', 'c13', '91615f03-6660-425c-9e8b-df536c766d71'),
('11111111-1111-4111-8111-111111111101', 'customer', 'c14', '966166e2-7165-495c-bf06-8fa6d3814a46'),
('11111111-1111-4111-8111-111111111101', 'customer', 'account-1', 'ca92c78f-95b0-413d-aec7-e12e012da68d'),
('11111111-1111-4111-8111-111111111101', 'customer', 'account-2', 'cb92c922-9a69-443d-8bca-9265d1e1aebe'),
('11111111-1111-4111-8111-111111111101', 'customer', 'account-3', 'cc92cab5-98d6-433d-9be1-6600061e2793'),
('11111111-1111-4111-8111-111111111101', 'customer', 'account-4', 'c592bfb0-9d8f-463d-9f2c-c4abeb1e69d4'),
('11111111-1111-4111-8111-111111111101', 'customer', 'account-5', 'c692c143-9bfc-453d-bb6b-f598a6556aa9'),
('11111111-1111-4111-8111-111111111101', 'lead', 'lead-1', '59c9d08c-5841-4da2-9eea-d5d9ae089bac'),
('11111111-1111-4111-8111-111111111101', 'lead', 'lead-2', '5cc9d545-5388-4aa2-a39d-8dc28e094077'),
('11111111-1111-4111-8111-111111111101', 'lead', 'lead-3', '5bc9d3b2-551b-4ba2-89b8-329754767bf2'),
('11111111-1111-4111-8111-111111111101', 'lead', 'lead-4', '56c9cbd3-5cfa-40a2-a1eb-2bb7b56daba5'),
('11111111-1111-4111-8111-111111111101', 'lead', 'lead-5', '55c9ca40-5e8d-41a2-953e-9e664e458e20'),
('11111111-1111-4111-8111-111111111101', 'lead', 'lead-6', '58c9cef9-59d4-4ea2-afc1-26fae8ba6ceb'),
('11111111-1111-4111-8111-111111111101', 'lead', 'lead-7', '57c9cd66-5b67-4fa2-9d1c-1b7854fa2476'),
('11111111-1111-4111-8111-111111111101', 'lead', 'lead-1795779438486', 'f5f9eb33-c23a-4b49-9bf3-782b5d53fc49'),
('11111111-1111-4111-8111-111111111101', 'lead', 'l1', '27b2f623-8a52-4463-84ab-d5f5cbd9e6fd'),
('11111111-1111-4111-8111-111111111101', 'lead', 'l2', '28b2f7b6-88bf-4363-ace4-fd2643f250ae'),
('11111111-1111-4111-8111-111111111101', 'lead', 'l3', '29b2f949-872c-4263-9ea9-3c423f209103'),
('11111111-1111-4111-8111-111111111101', 'lead', 'l4', '2ab2fadc-8599-4163-9a62-f1754b48bd44'),
('11111111-1111-4111-8111-111111111101', 'lead', 'l5', '2bb2fc6f-8406-4063-aa97-2ecb04a4b8d9'),
('11111111-1111-4111-8111-111111111101', 'lead', 'l6', '2cb2fe02-8273-4f63-bdd0-3080b247966a'),
('11111111-1111-4111-8111-111111111101', 'lead', 'l7', '2db2ff95-80e0-4e63-b385-6bb11f0a836f'),
('11111111-1111-4111-8111-111111111101', 'lead', 'l8', '2eb30128-987d-4d63-b72e-1fca3aab07a0'),
('11111111-1111-4111-8111-111111111101', 'deal', 'deal-1', 'efeaef0c-a741-4b10-972a-1b5581d4186c'),
('11111111-1111-4111-8111-111111111101', 'deal', 'deal-2', 'f2eaf3c5-a288-4810-851d-91bb1c48f737'),
('11111111-1111-4111-8111-111111111101', 'deal', 'deal-3', 'f1eaf232-a41b-4910-b8c8-da93a34aaab2'),
('11111111-1111-4111-8111-111111111101', 'deal', 'deal-4', 'eceaea53-abfa-4e10-a60b-a54d04404765'),
('11111111-1111-4111-8111-111111111101', 'deal', 'deal-5', 'ebeae8c0-ad8d-4f10-b28e-9fcb81510be0'),
('11111111-1111-4111-8111-111111111101', 'deal', 'deal-1795779589586', 'ca3e9f71-6ccc-4f29-b245-4974401db957'),
('11111111-1111-4111-8111-111111111101', 'deal', 'd1', '02459e6b-0d6a-40dd-a0f3-a7605722c415'),
('11111111-1111-4111-8111-111111111101', 'deal', 'd2', '03459ffe-0bd7-4fdd-906c-f24764f34e66'),
('11111111-1111-4111-8111-111111111101', 'deal', 'd3', '0445a191-0a44-4edd-a141-49f94f86479b'),
('11111111-1111-4111-8111-111111111101', 'deal', 'd4', '0545a324-08b1-4ddd-a3ca-ea977dd95d5c'),
('11111111-1111-4111-8111-111111111101', 'deal', 'd5', '0645a4b7-071e-4cdd-a76f-dd1217352691'),
('11111111-1111-4111-8111-111111111101', 'deal', 'd6', '0745a64a-058b-4bdd-a058-c9f7650482a2'),
('11111111-1111-4111-8111-111111111101', 'deal', 'd7', '0845a7dd-03f8-4add-badd-a65b319af127'),
('11111111-1111-4111-8111-111111111101', 'deal', 'd8', 'f9459040-0265-49dd-b6d6-d5ab4ced7ac8'),
('11111111-1111-4111-8111-111111111101', 'deal', 'd9', 'fa4591d3-00d2-48dd-aa5b-d340af452f2d'),
('11111111-1111-4111-8111-111111111101', 'deal', 'd10', 'ee984941-04ae-45fc-b569-188e86c80c33'),
('11111111-1111-4111-8111-111111111101', 'deal', 'd11', 'ed9847ae-0641-46fc-b646-48df393ede5e'),
('11111111-1111-4111-8111-111111111101', 'deal', 'd12', 'ec98461b-0188-43fc-b823-2fc4555ccc2d'),
('11111111-1111-4111-8111-111111111101', 'deal', 'd13', 'eb984488-031b-44fc-a8d8-5dfef30517c8'),
('11111111-1111-4111-8111-111111111101', 'deal', 'd14', 'f2984f8d-0afa-49fc-affd-232c66b1fe9f'),
('11111111-1111-4111-8111-111111111101', 'deal', 'd15', 'f1984dfa-0c8d-4afc-97fa-37683950129a')
ON CONFLICT (organization_id, entity, legacy_id) DO NOTHING;

COMMIT;
