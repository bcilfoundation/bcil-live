-- 084: FCB 2027 flyer email to every member (sent with the send-newsletter function, issue '2026-12-fcb27').
-- Safe to run more than once.
insert into public.newsletters (issue, subject, html) values ('2026-12-fcb27',
'🚨 It''s here! Finding Campus Balance 2027 · Saturday 23 January',
$html$<div style="background:#eef1f6;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:560px;margin:auto;background:#ffffff;border-radius:14px;overflow:hidden">
  <div style="background:#13294b;padding:22px 28px;border-bottom:4px solid #c9a227">
    <div style="color:#c9a227;font-size:13px;font-weight:bold;letter-spacing:2px">BCIL FOUNDATION PRESENTS</div>
    <div style="color:#ffffff;font-size:26px;font-weight:bold;margin-top:6px">Finding Campus Balance 2027 🎓✨</div>
  </div>
  <a href="https://live.bcilfoundation.org/fcb" style="display:block"><img src="https://live.bcilfoundation.org/flyers/fcb27-flyer-v2.jpg" alt="Finding Campus Balance 2027 flyer: Saturday 23 January 2027, 8:00 AM, Auditorium 900, University of Cape Coast" width="560" style="display:block;width:100%;height:auto;border:0"></a>
  <div style="padding:22px 28px;color:#13294b;font-size:15px;line-height:1.6">
    <p style="margin:0 0 12px">🎙️ <b>Host:</b> Solomon Agbesi<br>
    🌟 <b>Prof. Eunice Fay Amissah</b>, Director, CEGRAD<br>
    🌟 <b>Prof. Georgina Yaa Oduro</b>, Head, Dept. of Sociology and Anthropology</p>
    <p style="margin:0 0 12px">📅 <b>Saturday 23 January 2027 · 8:00 AM</b><br>
    📍 <b>Auditorium 900, University of Cape Coast</b></p>
    <p style="margin:0">🎟️ Free entry. Register now and bring a friend.</p>
    <p style="text-align:center;margin:24px 0 8px"><a href="https://live.bcilfoundation.org/fcb" style="display:inline-block;background:#c9a227;color:#13294b;padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:bold;font-size:16px">Register free for FCB 2027</a></p>
    <p style="text-align:center;margin:0;font-size:13px;color:#5b6b85">or go to <a href="https://live.bcilfoundation.org/fcb" style="color:#1e3f78">live.bcilfoundation.org/fcb</a></p>
  </div>
  <div style="background:#13294b;color:#ffffff;text-align:center;padding:18px;font-size:13px">
    <div style="color:#c9a227;font-weight:bold">Grooming Generational Leaders</div>
    <div style="margin-top:4px"><a href="https://live.bcilfoundation.org" style="color:#ffffff">live.bcilfoundation.org</a></div>
    <div style="margin-top:8px;color:#aab6cc;font-size:11px">You're receiving this because you have a BCIL Foundation account.</div>
  </div>
</div></div>$html$)
on conflict (issue) do update set subject = excluded.subject, html = excluded.html;

select 'FCB 2027 flyer email = ready' as status;
