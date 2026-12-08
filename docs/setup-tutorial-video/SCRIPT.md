# HopMail – Setup tutorial (voice script)

The finished video is `Videos/HopMail_Setup_Tutorial_DRAFT.mp4`. It plays on the Tutorial page (/client/tutorial) right before the client clicks **Get started** and opens the setup form.
14 short clips. Generate **one audio file per clip** and save them in the `audio` folder next to this file
as `clip01.mp3`, `clip02.mp3` … `clip14.mp3` (WAV is fine too).

## Voice settings
- A warm, friendly **female** voice. An **Indian English** voice is ideal
  (for example *Neerja* on Azure / Microsoft, or an Indian English female voice from the ElevenLabs voice library).
- Speed: a little slower than normal (about **0.9×**). Calm, smiling tone.
- Use the **same voice and settings for all 14 clips**.
- Keep the text exactly as written. Email addresses are spelled out on purpose so the voice reads them naturally.

---

**clip01 – Welcome**
Hello, and welcome to HopMail! Let me help you set up your company. It only takes a few minutes.

**clip02 – The four steps**
Setup has four simple steps: Mailbox, Departments, Classification, and Review. See this little HopMail logo? It hops along with you, so you always know where you are.

**clip03 – General mailbox**
Step one, Mailbox. At the top is your main mail ID, the email you signed up with. In General mailbox, type your company's shared Gmail address, like info at company dot com. HopMail reads this inbox. Mails that are not clear stay here, for you to check.

**clip04 – Connect Gmail**
Now click Connect Gmail, and sign in with that same Gmail address. Both must match. Click Allow, and you will come back to see Connected. Look, our logo pops up its ears! You can also connect later, but your account can be approved only after Gmail is connected. Now click Next.

**clip05 – Departments**
Step two, Departments. A department is a team, like Sales or Support. Type its name, and its own mail ID, like sales at company dot com. HopMail forwards this team's mails there. Each team needs a different mail ID, and it cannot be your General mailbox. Then write what the team handles, like quotes, prices and orders.

**clip06 – Exact phrases**
Exact phrases are optional, but very useful. Write words that only this team receives, one per line, like price quote, or bulk order. If a mail contains one of them, it goes straight to Sales. If a mail matches phrases from two teams, HopMail does not guess. It keeps the mail in General, for you to decide.

**clip07 – More departments**
Click Add department for every other team, up to twenty. Added one by mistake? Click Remove. When your teams are ready, click Next.

**clip08 – Classification**
Step three, Classification. Here you teach HopMail how to read your mails. Good news: everything is already filled in with examples. Keep them, or write in your own words. In About your company, write a few lines about your business. The AI reads this before every mail.

**clip09 – Sentiment**
Next is sentiment. It is the mood of a mail: positive, negative or neutral. Describe each mood with simple examples, in at least twenty characters.

**clip10 – Importance levels**
Then, importance levels. The most important level is at the top. You start with three: Important, Medium Important, and Not So Useful. Write which mails belong in each level. Tick Alert me, and you get a notification for that level. Fallback is the level HopMail uses when it is not sure. You can change colours, move levels up or down, or add new ones. Keep at least two.

**clip11 – Check and continue**
When you are happy, click Next. If something needs a change, HopMail shows it in red, so you know exactly what to fix.

**clip12 – Review**
Step four, Review. Check your summary. Read the agreement and tick the box. Your mail bodies are not stored. Then click Send for approval.

**clip13 – After sending**
That's it! Your setup now goes to the HopMail team for approval. This page updates by itself. If Gmail is not connected yet, you can connect it right here. Once you are approved, your dashboard opens, and HopMail starts sorting your mails. You can change your teams and classification later, any time.

**clip14 – Goodbye**
Every mail, to the right desk. Welcome to HopMail. Let's get started!

---

## Optional: exact app fonts for the video
The app screens use Instrument Sans and JetBrains Mono from Google Fonts (Funnel Sans is only used on the public landing page), which the video renderer can't reach.
If you want the video to use the exact fonts, run this once in this folder (it only downloads two small packages, it does not change your project):

    npm pack @fontsource/instrument-sans @fontsource/jetbrains-mono
