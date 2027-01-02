# Changelog

## 0.39.0 (unreleased)

- **Private mode for the assistant**: with memory on, a button beside **Send** lets you ask without the assistant remembering anything or using what it remembers. It stays on until you turn it off or close the project.

## 0.38.0 (2027-01-02)

- **Courses**: make a site part of a course in our new app Courses. Who signs in on the site then joins the course, and you see their pages and work beside their quizzes in Primer. **Learners** links to the course.
- **App list**: the list behind Cursive's icon has **Courses**, for the courses you teach or take and their students.

## 0.37.2 (2026-12-31)

- **Own domain**: visitors who open your domain with `http://` now always go to the secure `https://` address. While we set up the certificate, the **Publish** dialog says so instead of still waiting for your records.
- **Own domain**: the records to add are now rows that say whether each one is found, and a found one closes so you see what is left. A record's name is shown as DNS providers ask for it (`course` for `course.example.com`), and a click on a name or value copies it. Once both records are found, the dialog says the certificate is being made and keeps checking by itself.

## 0.37.1 (2026-12-31)

- **Notifications on your phone**: the gear in the list of notifications opens their settings on your account page, and a notification opens the page it is about. In the phone app neither did anything.

## 0.37.0 (2026-12-29)

- **Notifications**: a bell beside your account lists what happened in your projects and your account: an invite to a project or a team, a source that was retracted, your own domain going live or breaking, a payment that failed. Accept or decline an invite right in the list. A card at the bottom right says what arrives while you work, and the desktop app shows a notification of your computer while its window is in the background. Choose what comes in the apps, on your phone and by email under **Notifications** on your account page.
- **Published with Cursive**: the logo at the foot of a published site keeps Cursive's own color in every theme and with your own accent color. It took the color of the site before. Sites that are already published change too, without publishing again.
- **Own domain**: the **Publish** dialog marks **Own domain** as part of Pro on Free and Plus. When your domain can't be loaded, it says so and lets you try again.

## 0.36.1 (2026-12-29)

- **Opening Cursive in the browser**: the list of your projects shows the Scholarkit loader while it opens, as a project does. It showed only a line of text.

## 0.36.0 (2026-12-29)

- **Solve and plot**: click an equation to solve it, see the steps, plot it or have your own steps checked, as in our new app Formula. The answer or the plot goes under it on the page. Point at a plot and choose **Edit plot** to change it.
- **Charts**: choose **Make a chart** in the menu of a table or a database, or type `/chart` for data from Excel, Google Sheets or a CSV file. Pick bars, a box plot, a histogram, a scatter plot or a line, as in our new app Chart. When the table on the page changes, a note offers to update the chart.
- **Work in the background**: drafting a talk or poster, checking citations and **Fill column** go on while you write, and also when you close Cursive, if you use our model. A button at the bottom right shows how far they are, and a card says when one is ready. You see the work from your other Scholarkit apps there too. Results wait for you for 7 days.
- **Do not index**: a new switch in the **Publish** dialog keeps a site out of search engines, with its pictures and files. It's off until you turn it on.
- **History after a break**: in the browser, a page's history goes by the days you worked on the project, so one you leave alone for months keeps its snapshots. When you start again, the pages as you left them are kept too. Snapshots now count toward your storage, and the oldest ones make room when it's full.
- **Dates**: a date in a page's properties or in a database shows one calendar icon, beside its name, instead of two.
- **App list**: the list behind Cursive's icon has our two new apps: Formula, for math, and Chart, for charts of your data.
- **Fixed**: lists you choose from, such as a poster's size, have a border and padding everywhere.
- **Fixed**: a window stays open when you cancel choosing a file, such as a logo in **Customize site**.
- **Fixed**: menus have a thin border again, not a double one.

## 0.35.3 (2026-12-28)

- **App list**: the list behind Cursive's icon at the top left shows the main apps and the smaller ones side by side, so it fits on your screen. **Dashboard** opens all your projects, and **Scholarkit home** and **Documentation** open our website.
- **Dates**: a date in a page's properties, or in a database's filter, opens our own calendar, in Cursive's color, instead of the browser's.
- **Top bar**: calmer, so the page's name keeps its place. **Map**, **Check** and **History** are icons now. **Share** opens a menu to share the project, publish it as a site, export the page or draft a talk or poster from it.
- **Check**: our model checks your citations faster.
- **Reference check**: **Look it up** says so when it finds nothing.
- **Presentations**: type `/slide` to go on with a new slide, or click **Add slide** under the slides in the sidebar.
- **Equations**: `/formula` finds **Equation** right away.
- **Automata**: a new or changed automaton shows its states and symbols in math type on your page, with q₀ for q0, as in its editor.
- **PDF**: a picture at the top of a page no longer prints with an outline. The reference list leaves out **Retracted** and **Read the notice**, which are there for you while you write.

## 0.35.2 (2026-12-28)

- **App list**: in dark mode, the Scholarkit icon in the list behind Cursive's icon has a dark tile and lighter colors, so its shapes are easier to see.

## 0.35.1 (2026-12-28)

- **Dark mode**: main buttons have a thin border, as they have in light mode.

## 0.35.0 (2026-12-27)

- **Find a symbol**: click **Find a symbol** while you edit an equation to search symbols by name or by what they mean, such as "element of", or draw the one you're after. It reads your drawing on your own device. It works on every plan, in the phone app too, and offline in the desktop app.
- **Symbols in a sentence**: type `/symbol` to find one and put it in your text.
- **Draw a diagram from text**: select your method and choose **Ask**, then **Draw a diagram**. The diagram editor opens with a first drawing of it, and the assistant marks every number that isn't in your text. In every diagram, the bar at the bottom changes the drawing when you ask. It comes with Plus and Pro, or works with your own provider.
- **Diagrams in Firefox**: **Ctrl+C**, **Ctrl+X** and **Ctrl+V** copy, cut and paste the shapes you selected. They did nothing.
- **Reference check**: a paper that was retracted, or that its journal has published an expression of concern about, is marked where you cite it, in the reference list and in the menu that opens when you type `@`. **Check** at the top now has two tabs: **Citations**, as before, and **References**. There you see when and why a paper was retracted, and look up missing DOIs and the published version of a preprint. Your references change only when you choose **Add DOI** or **Use published version**.
- **Links between notes**: a link to a note without a title follows the note when it gets one. It kept reading `[[Untitled]]` and led nowhere. Adding a note could also change links to the note you had open into `[[Untitled]]`.
- **App list**: Automata, Figure and Logic have new icons, with a white page like the other apps, in the list behind Cursive's icon.

## 0.34.0 (2026-12-27)

- **Templates for diagrams**: a new diagram shows four more: a procedure in lanes, a class diagram, a sequence diagram and a database model.
- **Tables and lanes in diagrams**: **More shapes** has a table, and lanes that show who does what. Double-click a cell and type: **Tab** goes on to the next one, and makes a new row at the end. Drag rows, columns and lanes to move them, or their lines to resize them.
- **UML and databases in diagrams**: draw classes, lifelines and database tables with their keys. Click **Arrow** twice for a line for each relation, such as **Is a kind of** and **One to many**.
- **More shapes for diagrams**: 16 new ones, in groups, such as a cloud, a cube, a speech balloon and a block arrow. **Turn** in the panel turns a shape a quarter.
- **Tidy up a diagram**: choose **Tidy up** beside **Undo**, or press **Shift+T**. The shapes your arrows connect get even space, top to bottom or left to right, and arrows go around what is in their way. Select a few shapes to tidy up only those. Nothing moves until you ask, and **Undo** puts it back.
- **Diagrams on a narrow screen**: **Show the whole drawing** keeps the top of your diagram clear of the bar. It could end up behind it.
- **Formulas in diagrams**: words in a formula can have accents, as in `v_{\text{größe}}`. The drawing showed such a formula as its LaTeX.
- **Automata and grammars**: type `/automata` to make a finite automaton, a pushdown automaton, a Turing machine, a grammar or an L-system in a page. Everything our app Automata does is in the dialog: test words, step through a parse and convert, such as an NFA to a DFA. The result goes under the original on the page. Type a kind, such as `/grammar`, to open it right away.
- **Truth tables and proofs**: type `/logic` for a truth table, or a natural deduction proof in lines or as a tree. Mistakes and counterexamples show while you work, as in our app Logic.
- **Edit on the page**: point at an automaton, a grammar, a truth table or a proof and click **Edit** to change it. Pictures you saved from Automata before open here too, so you no longer leave Cursive for them. They take a caption and a number like an image, turn light on a dark page, and exports and published sites hold only the picture. It works on every plan, and offline in the desktop app.

## 0.33.1 (2026-12-24)

- **Desktop and phone apps**: the Mac, Windows and iPhone versions of 0.33.0 couldn't be built, so 0.33.0 only reached the browser. This version has everything from it.

## 0.33.0 (2026-12-24)

- **Phone app**: every button, row and tab shows that you pressed it, and your phone gives a light tap when you switch tabs or save a quick note.
- **Phone app**: when a change can't be saved on your phone, a message says so. It looked saved.
- **Phone app**: a project and a page slide in when you open them and slide out when you go back, and the list under them is where you left it. It jumped to the top. On an iPhone, swipe from the left edge to go back.
- **Phone app**: on Android, the Back button goes back one screen or closes the sheet that is open. It left Cursive.
- **Phone app**: a sheet slides away when it closes, and you can drag it down by its handle. Each tab keeps its place while you look at another.
- **Phone app**: while a project or your list of projects opens, the screen shows its header and grey rows where the list comes, and the list fades in. A blank screen with a loader showed. Pull the list of projects down to load it again.
- **Phone app**: a line shows under the header once the list under it is scrolled. On Android, the screen while Cursive starts has Cursive's own background, in light and dark.
- **Phone app**: when your sign-in ends while Cursive is open, the sign-in screen shows right away and says so. Requests failed one by one until you opened the app again. What you changed on the phone is still there once you sign in again.
- **Phone app**: when another account signs in on the phone, what the phone kept for the account before is removed first, and the new account is asked about AI itself.
- **Phone app**: Cursive uses less memory in a long session. The pictures of a project are let go when you close it, and the ones you looked at longest ago before that. Every picture you saw stayed in memory.
- **Phone app**: a screen reader says **Someone is on this page** for the dot beside a page that someone else has open.
- **Templates for diagrams**: a new diagram shows eight that many papers have, such as a participant flow (CONSORT 2025), the literature selection of a review (PRISMA 2020), a path model and a concept map.
- **Formulas in diagrams**: choose **Formula** in the panel to write one in LaTeX, or type it between dollar signs in the text. The drawing changes while you type, with keys for fractions, roots and Greek letters. **Superscript**, **Subscript** and **Signs** are there for R², β₁ and Greek letters.
- **Tooltips**: the name of a button now shows in Cursive's own style, sooner than the grey one of your system, and also when you reach the button with **Tab**.
- **Download the apps**: the menu with the other systems shows in full. The edge of the dialog could cut off its top.
- **Settings**: the **Add Zotero** menu shows in full near the edge of the dialog, and closes with Escape or a click elsewhere.
- **App list**: a line sets the smaller apps, from Rapport on, apart in the list behind Cursive's icon.
- **Pictures in diagrams**: choose **Picture** or paste one to add a photo, a graph or a scan, also from your project. Double-click it to crop it, also to a circle.
- **Labels on a picture in a diagram**: choose **Label a spot** and click on what you want to name. Labels show with a line beside the picture, as numbers with a list below it, or on the picture itself. A picture can have a letter in its corner, a caption and a description for people who can’t see it.

## 0.32.0 (2026-12-24)

- **App list**: the list behind Cursive's icon at the top left has Automata, Figure and Logic too.
- **Diagrams**: on a narrow screen, the shape you select stays in view when its options open below the drawing. It could end up behind them.
- **Assistant**: its sign is now an outlined spark, and its icons have the same line as the others in Cursive.

## 0.31.0 (2026-12-24)

- **Diagrams**: type `/diagram` to draw boxes, arrows and shapes in a page, such as a study design or a flowchart. **Edit diagram** opens the drawing again whenever you want to change it. A diagram takes a caption and a number like an image, and exports and published sites show it as a picture. It works on every plan, and offline in the desktop app. Our app Figure opens it too.
- **Automata**: a picture you saved from Automata, our app for automata and grammars, has an **Open in Automata** button when you point at it. Change it there and save, and the page shows the new picture. A site you publish and a page you export hold only the picture.
- **Loading screen**: the four shapes of the Scholarkit icon go round while Cursive opens. A ring turned there. They stand still when your device asks for less motion.

## 0.30.0 (2026-12-24)

- **Learners sign in with a student account**: on a published tutorial, your students sign in with their name, university email and a code we send there. They need no Scholarkit account. What they did before stays theirs once they link the account they used.
- **Processor agreement**: accept it once, or ask someone at your university to, before learners can sign in. **Publish** asks for it under **Learners**. One you accepted in Primer counts here too.

## 0.29.1 (2026-12-23)

- **Phone app**: the buttons in the bar above the keyboard, such as **Bold** and **Bulleted list**, work on the iPhone. They did nothing. Tap a list button once more to turn the list back into text.
- **Phone app**: **Cite a work** opens its list right after a word too. With text selected, it and **Link to a page** go after that text. They replaced it.
- **Phone app**: selecting text shows only your phone's own menu, with Cut, Copy and Paste. Cursive's toolbar and its right-click menu showed on top of it.

## 0.29.0 (2026-12-23)

- **Download the apps**: in the browser, a new button above **Settings** opens a dialog with the desktop app. It offers the installer for your computer first, with the other systems and formats in its menu. The phone app for iPhone and Android is there as **Coming soon**.
- **Your projects**: in the browser, a project that is made, renamed, shared with you or deleted on your phone or in another window shows right away. You had to reload the page. An open project takes its new name too.
- **Phone app**: **Manage account** opens your account page without plans or AI credits to buy. You buy those in the app, under **Settings**.

## 0.28.1 (2026-12-22)

- **Phone app**: **Settings** no longer scrolls sideways.
- **Phone app**: the switch for the assistant in **Settings** is now called **Enable AI assistant**. The line under it says what goes to Mistral.
- **Phone app**: **Settings** has one row to buy AI credits, **Buy AI credits**. **Buy credits** above it did the same.
- **Empty views**: in the phone app and in **Map of this page**, a view with nothing in it says so in the middle instead of at the top.

## 0.28.0 (2026-12-22)

- **Spelling**: Cursive has its own spelling check, in the browser and in the desktop app. Right-click a word with a red underline for corrections, to add it to your dictionary or to ignore it in this project. It used your system's check, which marked English words as wrong when it expected another language and showed no corrections.
- **Spelling**: write in more than one language. Each paragraph is checked in the language it is written in: English, Dutch, German, French, Spanish or Italian. Choose the languages you write in under **Settings → Writing**, or set one with a right-click under **Spelling language**.
- **Grammar and style**: with a Scholarkit account, on every plan, LanguageTool marks grammar and style in blue. Right-click for the fix, or to turn a rule off. It is on in the browser. In the desktop app you turn it on under **Settings → Writing**, because it sends the text it checks to our server.
- **Pages**: an argument map, a table or a database that doesn't fit the width of your text takes the full width of the page, so you see more of it without scrolling sideways. Smaller ones stay as wide as the text.
- **Your projects**: in the browser, Cursive's start page now lists all your projects, with the last edited first and a search field. The **⋯** menu next to one renames, deletes or leaves it, as on the Scholarkit home. **New project** opens the form in front of the list.
- **Scholarkit home**: **New Cursive project** opens the form there, and **Create** takes you to the new project in Cursive.
- **Sidebar**: when you drag a page or a slide, it follows the pointer and an empty slot shows where it lands. Before, only a thin line showed. In the space below the last page, it lands at the end.
- **Map of this page**: click the words **Show cited works** to turn the toggle on or off, not only the toggle itself. When it's off, you now see the whole toggle. Before, only its white dot showed.
- **Databases**: the card you drag on a board follows the pointer, and a dashed slot shows where it lands. You can also let go of it in the empty space below a column.
- **Pages**: a block you drag by its grip follows the pointer too, and the slot shows its place between the other blocks.
- **Phone app**: on the iPhone, the bar with bold, lists and citations sits on the keyboard. The iPhone's own bar with arrows and a check mark covered it.
- **Phone app**: on the iPhone, the top of the screen stays in place when the keyboard opens. The whole page slid up under the clock.
- **Phone app**: tapping a field no longer zooms in on the page on the iPhone.
- **Phone app**: in a field of a block, such as a learning goal, the bar above the keyboard has **Undo** and **Hide the keyboard**.

## 0.27.0 (2026-12-22)

- **Properties**: a list keeps a text with both quotes and a comma in it in one piece.
- **Phone app**: the list of projects has a new look. Your projects show when each was last edited, and projects shared with you are in a group of their own. **Continue writing** on top opens the page you last had open on the phone.
- **Phone app**: make a project on your phone with **New project**, from a name and a template.
- **Phone app**: tap your picture on the list of projects for your plan, usage, AI credits and **Sign out**. Before, you had to open a project first.
- **Phone app**: Cursive opens without a connection and lists the projects it last knew. It asked you to sign in.
- **AI credits**: the bar for this month's AI fills up as you use credits, like the bars for storage and cloud compile. It showed what was left, so it looked full when you had hardly used any.
- **Usage bars**: storage, cloud compile and AI credits turn orange from 80% used and red from 90%. From 80%, the account menu says when your credits or cloud compile reset, such as **Resets in 3 days**.
- **App list**: Cursive's icon at the top left opens a list of the Scholarkit home and all six apps, so you can go from one to another. In the desktop app, the list starts with **All projects** and opens the other apps in your browser. From an open project in the browser, it leads to the Scholarkit home again; the icon went to the page for a new project.

## 0.26.0 (2026-12-22)

- **Check citations**: the new button above a page compares every citation with its source in Binder. Quotes are checked word for word, with the page, without AI and on every plan. For a paraphrase, the assistant reads the closest passages of the source and says whether they support your sentence: **Supported**, **Partly supported**, **Not found in the source** or **Says otherwise**, always with the passage it goes by and a link to that page in Binder. Paraphrases use a little of your AI credits on Plus and Pro, or your own model on any plan, and you see how many there are before the check runs. A citation whose source has no file or no text says so. **Use the source's words** proposes the quote as the source has it and **Suggest wording** a sentence the passage supports: nothing changes in your page until you choose **Keep**.
- **Citations**: cite a passage by the numbers every edition has: Stephanus pages for Plato, Bekker numbers for Aristotle, the Akademie edition for Kant and more. Click the citation and type 514a under **Passage**. Chicago, MLA and Harvard write (Rep. 514a), APA writes (Plato, 1892, 514a) and the numbered styles [1, 514a].
- **Citations**: for a work from Binder, choose from the passages you highlighted there. **Open at 514a** opens the source at that passage.
- **References**: **Cite as** changes a work's short title, such as Rep. The reference list says what a work is cited as, also on published sites.
- **Phone app**: **Copy** and **Report** under each answer of the assistant. In a project someone shared with you, tap its name to leave or report it.
- **Phone app**: before your first question, Cursive asks if it may go to Mistral, which runs the assistant's model in the EU, and says what Mistral gets. **Send questions to Mistral** in **Settings** turns it off again.

## 0.25.0 (2026-12-22)

- **Phone app**: Cursive on your iPhone or Android phone, for your notes and writing on the go. Read your pages and write in them with a bar above the keyboard, add photos from your library or the camera, jot a **Quick note** from the app icon or the **+** button and ask the assistant about your pages. Your projects work offline. Plans and AI credits are sold in the App Store and Google Play.
- **Assistant**: numbered and bulleted lists in its answers show their numbers and bullets.
- **Phone**: signing out clears your projects and their images from your phone, after sending the changes you made to your account. If it can't send them, it says which projects and asks first.
- **Android**: your sign-in is encrypted by the phone's own key store, and nothing from Cursive goes into a Google backup or to a new phone.

## 0.24.0 (2026-12-21)

- **Help**: **Source code on GitHub** in the Help menu opens the app's public repository, where you can report a bug, suggest an idea or read the code.
- **Browser**: **Load new version** says “Loading…” while the new version opens, and “Saving…” only while your latest changes are still being saved.

## 0.23.0 (2026-12-21)

- **Teams**: share a project with everyone in a team at once, under **Teams** in the Share dialog. Everyone in the team opens it, and people who join later too. Creating a team comes with Pro; the people in it can be on any plan.
- **Team policies**: a team's owner and admins can ask for two-step verification, limit sharing outside the team and choose which AI may read its projects. Review links and publishing follow the team's policies too.
- **Browser**: a project shared with you through a team that asks for two-step verification opens a page that explains how to turn it on.
- **Browser**: a link to a project that was deleted, or isn't shared with the account you're signed in with, opens a page that says so. It shows the account, with **Switch account** to sign in with another one and come back, and your recent projects.

## 0.22.2 (2026-12-18)

- **Published sites** list their pages in the order you gave them in Cursive's sidebar, and open on the first one, instead of by name.

## 0.22.1 (2026-12-18)

- **Help**: **Cursive documentation** in the help menu opens our new docs, with guides for writing with citations, turning a paper into a talk, keeping a reading list and teaching a course, a reference for every feature and a FAQ.
- **Assistant**: a long name in the ask bar, such as a book's title, is cut short, so there's always room to type your question.
- **Argument maps**: in a narrow place, such as the notes next to a source, the map's name and **Show full size** share the top row and the views sit under them.
- **Slides**: a slide that holds more than fits says so again above it, with **Split into two slides** and **Smaller text**. It said “Fits the slide” whatever it held.

## 0.22.0 (2026-12-16)

- **Account menu**: shows this month's cloud compile on Free and this week's on Plus, with the date it starts again. What's unlimited on your plan, such as cloud compile on Pro and review links on Plus and Pro, has no row.
- **A shorter Publish dialog**: each setting is now one row that shows what it is set to: address, own domain, look, sites page, Map page and learners. Click a row to change it. A published site shows its address at the top, with buttons to copy and open it. Rows you changed say so until you publish again.
- **Customize your site**: **Customize site** in the Publish dialog opens the site's look over the whole window, with its home page next to it in light or dark, on a computer or a phone. On Plus and Pro, give the site its own name and logo, a browser tab icon and a picture for shared links, up to 6 links in its header and your own footer line, and hide the page list. On Pro, pick an accent color for any theme, with a shade made for dark pages, and typefaces for headings and text, and leave out “Published with Cursive”. The site takes the changes when you publish again.
- **Your sites page**: under **Sites page** in the Publish dialog, pin a site as a card at the top of your sites page, list it with your other sites, or leave it off. In your account, **Sites page** adds a headline, a few lines about you and your links such as ORCID, and sets the order of up to 4 pinned sites.
- **Your own domain** (Pro): show a published site at an address of your own, such as course.example.com. **Publish** shows the two DNS records to add and checks them for you. Choose whether the scholark.it address sends visitors to the domain or keeps working too. Your sites page can have a domain of its own on the account page.

## 0.21.0 (2026-12-15)

- **Argument maps**: type `/argument` in a page to map an argument: a conclusion, the reasons for it, objections and replies, as boxes with arrows. Switch to **Standard form** to read it as numbered premises and conclusions. A citation on a claim shows in the page's style, and a published site shows the map and its standard form. Exports print the standard form. **Show full size** opens a map over the whole window, with room to work on a large one.
- **Argument map sources**: **Link source** on a claim offers the page's works, to cite one with its page or chapter.
- **Draft and check argument maps**: ask the assistant to map an argument in a page. It proposes a map after the paragraph, citing the page's works, that you insert or discard. **Check** on a map asks the assistant for remarks. It never changes a map.

## 0.20.1 (2026-12-15)

- **Opening in the browser**: a page that opens while we publish a new version reloads once to get it. If it still can't start, for example when you're offline, it says so and offers **Try again** instead of staying blank.
- **Desktop app**: comes with newer versions of the libraries it's built on, including a fix for a memory safety issue on Linux.

## 0.20.0 (2026-12-14)

- **Drawings**: the start page with no projects yet and a project map without links show a drawing in Cursive's color, in light and dark mode.
- **Right-click in text**: fields and the editor show our own menu, with Cut, Copy, Paste and Select all, in the browser and the desktop app. Shift+right-click shows your browser's menu, with its spelling suggestions.
- **Block menu**: click the grip next to a block, or right-click it, to turn the block into another kind, add a block below, duplicate, copy, move it up or down, or delete it.

## 0.19.0 (2026-12-13)

- **New names**: Outline, our study planner, is now called Waypoint, and Mumble is now Rapport.
- **AI credits**: the assistant and every other AI feature on our model now use one monthly budget, shown as credits: Plus has 1 a month and Pro 3. The account menu and the assistant show what is left. When they are used, **Buy credits** opens your account page: extra credits are €9 each and kept for 12 months.
- **The assistant** answers on Mistral Large, and repeats of the same document cost less. A database's **Fill** column uses a smaller model, so it uses fewer credits.
- **Share** works on Plus too: a project can have up to 2 people besides you, open invites included. Pro has no limit, and the share dialog says how many there are.
- **Getting started**: a ten-minute tutorial for Cursive is now in our docs. Open it from the **Help** menu or from the start page.
- **Report this page**: every page of a published site now has a link in its footer to report it to us. It shows once you publish again. Sites of accounts made in the last 7 days are kept out of search engines.
- **Rate your experience**: tell us how Cursive is working for you, as Bad, Good or Great, with a message if you like. Pick **Rate your experience…** in the **Help** menu any time. After a week of use, Cursive also asks now and then in a small card in the corner, at most every three months.

## 0.18.0 (2026-12-11)

- **Posters**: add a poster from the sidebar's **+** menu, or start from the new **Conference poster** template. A poster is one sheet, A0 to A3 or 36 × 48 inches, upright or on its side, in two to four columns and one of six colors. Each `---` starts a column and each heading 2 a section. A column that runs past the bottom says so, with a way to fix it, and the panel shows the smallest text in points and from how far away it reads.
- **Export poster**: **Export…** on a poster saves a PDF for printing at the poster's size, or on a smaller sheet for a test print, a small PDF to share, one large PowerPoint slide, or a PNG picture. Before you print it shows the smallest text in points and names each image that will look blurry, below 150 dpi.
- **Posters on your site**: a published poster is a page of its own, with its header in the poster's color and its columns side by side, one under the other on a phone.
- **QR code**: tick **Show a QR code** in a poster's panel to put a code in its header that opens the poster on your site. Export says where the code leads, or that the project isn't published yet.
- **Draft talk or poster**: on a paper, the assistant drafts a talk (10, 15 or 20 minutes, with speaker notes) or a poster as a new page next to it, from the paper's own text, figures, tables and citations. Each slide and section says which part of the paper it comes from, and the draft names any number the paper doesn't have. **Undo draft** takes it away, **Keep** keeps it. With Plus and Pro, or your own model on any plan.
- The site theme **Poster** is now called **Gallery**. Sites that use it keep it.
- **Settings** in the browser opens on **Appearance** now, instead of an empty **General** section.
- **The status line** at the bottom says **Saved**, then fades after two seconds. What needs your attention stays, such as working offline or someone else in the project.
- **The upgrade dialog** lists Practice in Primer, our new app for practice and cards, among what Plus adds, in place of Quiz me.

## 0.17.0 (2026-12-10)

- **In your browser**, Cursive has its own address: [cursive.scholarkit.app](https://cursive.scholarkit.app), with each project at cursive.scholarkit.app/projects/… instead of app.scholarkit.app/cursive/projects/…. Signing in and your account page are at account.scholarkit.app, and app.scholarkit.app lists everything you have in every app. Sign in once more after the move. After that, one sign-in covers every app.
- **The desktop app** signs in and syncs through api.scholarkit.app, and opens your account page at account.scholarkit.app.

## 0.16.0 (2026-12-09)

- **Profile photos**: the people in a shared project show with their photo in the header and in **Share**, once they add one on their account page. Your sites page shows yours too. **Settings**, **Account** has a link to add or change it.

## 0.15.0 (2026-12-09)

- **Settings** show less text. Each setting's explanation is behind the info icon next to its name: point at it or click it to read it. The lines under the section titles are gone. What you need to see stays in view, such as where your text goes.
- **Dialogs** show less text and close the same way: every dialog has an X in its corner, and a dialog with an action ends in **Cancel** and that action. **Share** is the invite row and the people, and **Export…** in the header has Binder's icon; in its dialog, **Print…** sits next to **Download**.
- **Dates** in databases and assignments use our own date field, in the language of the interface ("Dec 9, 2026"). The status bar shows a page's path only for a project on this computer.
- The desktop app comes with newer versions of the libraries that read JSON, web addresses and cookies, which fix known security issues in them.
- The desktop app still finds a new version when our server can't be reached: it then looks at the releases on GitHub.
- **Less text**: empty views show a short line, key hints show the keys of your own system (⌘P on a Mac, Ctrl+P elsewhere), and the help menu lists **Keyboard shortcuts**.

## 0.14.0 (2026-12-08)

- **Search** finds words in any order, forgives a typo and finds other forms of a word, such as _students_ for _student_. Results come one per page, with the passages that match. Put words in “quotes” for a phrase, and type -word to leave a word out.
- In the desktop app, search keeps its index on your computer, so a large project is ready to search as soon as you open it. It also finds word forms in 17 languages, such as _Studenten_ for _Student_.
- The desktop app reads only the BibTeX files you add under **Settings**, **Sources**, **BibTeX files**, and no longer follows a link from one of them to another file. A file you added before this version says it can't be read: click the arrows next to it and choose the file again, once.
- An invite to a shared project now works only for the email address it was sent to. Signed in with another account, the invite page says whose invite it is and lets you switch accounts, so a link forwarded by mistake opens nothing.

## 0.13.0 (2026-12-07)

- **Sync** is now one switch for all your projects, under **Settings**, **Account**, **Sync**, instead of a choice for each project. It's on once you're signed in: each project you open is kept in your account too, so it's in the browser and on your other computers. Turn it off and your projects stay only on this computer. Sharing, publishing and **Open from your account** ask to turn it on when it's off.

## 0.12.0 (2026-12-07)

- **Contact support**: ask a question, report a problem or share an idea from inside Cursive. Click the question mark next to **Settings**, or the account menu, and choose **Contact support…**. The message says which version and system you use unless you turn that off, and we reply by email, usually within two working days. You don't need to be signed in. The question mark also opens **Cursive on scholarkit.app**.
- **Assistant memory**: with Plus or Pro, the assistant can remember what helps next time: about you, about Cursive and about each project, with our model, your own key or a model on this computer. It's off until you turn it on in your account. **Settings**, **Assistant**, **Memory** sets Cursive and this project apart, or clears what the assistant remembers. When it keeps something, the answer says **Memory updated**. Only you have it, also in projects you share.
- **Upgrade to Plus** and **Upgrade to Pro** in the account menu now show what the plan adds and its price, monthly or yearly, with the student price on Plus. **Get Plus** or **Get Pro** opens your account with that choice made, ready to pay.
- **See plans** for the assistant, assistant memory, paper search, sharing and site themes now shows what the plan adds for that feature and its price, in the same window as the account menu. On Plus, when this month's assistant is used up, **Get more with Pro** shows what Pro adds.

## 0.11.0 (2026-12-03)

- **Databases**: keep a reading list, a glossary or a log as a table of pages. **Add database** in the sidebar makes one; every entry is a page of its own, with its properties at the top. Add properties of any kind (status, tags, dates, citations, links and more), and save views with their own filters, sorts and columns. **Import CSV…** turns a spreadsheet into entries, and **Export this view as CSV** gives one back. Every plan, Free too.
- **Databases** show as a **Board** by status, a **List** in groups, a **Gallery** of cards or a **Calendar** by date, next to tables; drag a card to change its status. Type **/database** to show a database in any page, or to make one from six templates: reading list, course schedule, glossary, thesis chapters, research log and data table; **Add database** in the sidebar offers them too. Page and citation properties pick from your pages and from the works your pages cite, a word count can show progress toward a target, and **Add from Binder…** adds papers from your binders, one entry each, with the reference in the entry's page.
- **Databases** on published sites: a database's page shows all its views, with tabs, a search and tables you can sort by a column, and a **/database** block shows its one view. Every entry is a page of the site. Turn off **Show on published sites** in a property's menu to keep it to yourself, such as supervisor feedback, and add `publish: false` to a page to leave it off the site. In a PDF, Word, HTML or course export, a database's page shows its first view as a table, a board as a table per column and a calendar as a list of dates.
- **Fill column** in a database table: the assistant reads each entry's page and proposes a value for a property, such as the method or the sample of each paper in a reading list. Accept or reject each suggestion, or all at once; nothing changes until you do. Under a table, click below a column to sum it up: count the filled cells or checked boxes, or show the sum, average, median, smallest or largest number, or the earliest or latest date. The summary shows on published sites and in exports too.
- **Map**: see what a page is connected to. **Map** in the header opens a small map next to the page, with the pages it links to, the pages that link to it and the works it cites, one or two steps out. A work you cite on several pages is one dot, and a reading list entry that holds a work's citation stands for that work. Click a dot to open its page. Every plan, Free too.
- **Map of the project**: the map button in the sidebar shows every page and cited work at once. Show or hide cited works, attachments and pages without links, color the dots by folder or by a database field such as Status, and **Point out** what needs work: pages nothing links to, works cited on one page, or reading notes no other page uses yet. **Find a page** takes you to its dot, and hovering a dot lists what it's tied to, with **Open note** and **Open in Binder**. Every plan, Free too.
- **Map on published sites**: turn on **Add a map** when you publish, and the site gets a **Map** page, linked at the top of its page list. It shows the site's pages and the works they cite, with links, page properties and citations as lines; hover a dot to light up its lines, and click it to open the page. Pages left off the site and private properties stay off the map. Every plan, Free too.
- In the browser, a link to one page of a project opens that page. Outline's Take notes opens a lecture's page this way.
- Outline's Start writing makes a Cursive project for a hand-in, with the brief on its first page, and shows how many words you wrote in Outline.

## 0.10.1 (2026-12-01)

- On macOS, the window that opens from the download now shows you where to drag Cursive to install it.
- Published sites are kept further apart from each other on scholark.it. A page of a site without tutorial blocks now runs on its own, so a reader's light or dark choice is no longer remembered from page to page; it still follows their system. Readers who sign in to a tutorial stay signed in in a way no page can read.

## 0.10.0 (2026-11-30)

- **Settings** is one window with a list of sections, the same as in Polemic and Binder: General, Appearance, Assistant, Sources and Updates. Search at the top finds a setting in any section. Citation sources are now under **Sources** instead of References, switches replace the checkboxes, and the window closes with × or Escape. On a phone or a narrow window, the list of sections comes first and a section opens over it.
- Choose **Light**, **Dark** or **System** in **Settings**, under **Appearance**. Cursive follows your system until you pick one, and remembers your choice on each device. Published sites and PDFs stay light.
- **Settings** has an **Account** section, with the same card as the avatar menu: who is signed in, your plan and its usage, syncing the open project, **Upgrade**, **Manage account** and **Sign out**. Signed out in the desktop app, it signs you in.

## 0.9.0 (2026-11-29)

- Type `@` to cite a work from the binders in your Scholarkit account, and from those shared with you: they show first, with their binder's name. The page keeps its own copy, **Check Binder** under the references says when a work changed in its binder, and **Open in Binder** on a citation opens it there. Choose the binders in **Settings**, under **Your binders**. Every plan, Free too.

## 0.8.0 (2026-11-28)

- On the account page, **Release news by email** gets you an email when a new version of Binder, Polemic or Cursive is out, at most once a month. It stays off unless you turn it on.
- **Published with Cursive** at the bottom of a site now leads to Cursive on our website instead of its code.
- In the browser, **A new version is available** shows at the bottom left after we update Cursive. **Load new version** saves your work first, then loads it; **Later** hides it until the next version. The desktop app's **Update ready** card has the same look.
- The account menu shows how much of this month's assistant you've used, on Plus and Pro, next to storage.
- The assistant speaks Dutch, German, French and Spanish too: its buttons, menus and messages follow the interface language.
- A shared project no longer shows **Reconnecting…** for a connection that comes back within 2 seconds, as it does while we update the services. In the browser, a page that was open during an update reloads itself if it needs to, instead of leaving part of it blank.

## 0.7.0 (2026-11-27)

- Cursive has the assistant of Polemic and Binder. **Ask** next to your avatar opens it as a bar over the page, or as a panel on the right if you choose that in **Settings**, in **Assistant**. It reads your pages, and each quote in an answer is checked word for word against the page it comes from.
- With text selected, click **Ask** in the toolbar, or press Cmd+J (Ctrl+J on Windows and Linux), for ready actions: **Make it shorter**, **Make it clearer**, **Fix spelling and grammar**, **Translate into English**, **Find a source to cite** and **Check its references**. Nothing changes until you apply its card: a rewrite shows what changes, a paper you cite goes after your sentence and into the references, and a reference that doesn't match its DOI comes with its fix.
- The assistant runs on our model with Plus and Pro, and on your own provider or a model on your computer on any plan. Finding papers and checking references need your Scholarkit account.

## 0.6.0 (2026-11-26)

- The desktop app works live in projects you share with others, as the browser does: you see their faces and carets, and their changes come in as they type, while every page stays saved in your folder. Projects only you work in sync as before.
- In the browser, the Markdown view shows the carets and selections of the people working with you, with their names, as the page does. A name shows when they type or move, then fades; point at their caret to see it again.
- In the browser, clicking a face in the header opens the page that person is on, and the status line says who is working with you, such as "Live with Anna and Tom". When the connection drops, it says your changes are kept.
- The faces and carets of the people in a project have the same colors as in Polemic.
- Export a page or the whole project as a **Course**: one Common Cartridge file to import in Canvas, Moodle or Brightspace. Pages become pages, with their images and equations, and each page's quizzes, blanks with one gap and exercises become one quiz after it, which the platform grades. Put in order, blanks with several gaps and assignments stay on their page.

## 0.5.0 (2026-11-26)

- Inviting people to a project comes with Pro. The people you invite can be on any plan, Free included. When you move to Plus or Free, the people in your projects keep their access, but you can't invite anyone new; **Share** shows **See plans** instead.
- Dropdowns open Cursive's own list instead of your system's, in the same style as the rest of Cursive: a code block's language, the citation style of your references, a person's role in **Share** and the interface language in **Settings**.
- After `@`, type several words, such as an author, a word from the title and a year: `@stickgold sleep 2005`. The menu searches all of them and closes at a comma or a full stop, at a new line, or when nothing matches, so you can keep writing.
- Scroll bars are slim and rounded, in Cursive's grays, and in dark mode too.

## 0.4.1 (2026-11-26)

- Type `@` and a few words of a title, or an author's name, to cite a paper from OpenAlex's 480 million works. It comes with Plus and Pro and needs your Scholarkit account: Plus finds titles and authors and looks up the rest when you cite, Pro shows each paper's year and journal as you choose.
- **Publish** puts your site on scholark.it, under your username: `scholark.it/@yourname/site-name`. Your first publish makes your username from your name; change it on your account page. `scholark.it/@yourname` lists all your sites.
- Cursive's icon at the top left takes you back to your projects, as in Polemic and Binder: in the browser to your Scholarkit home page, in the desktop app to the list of projects. In the browser it replaces the **Scholarkit home** link.
- In the browser, your avatar is at the top right, as in the desktop app, Polemic and Binder. It opens **Manage account** and **Sign out**.
- **Settings** moved from the top of the page to the bottom of the sidebar, as in Binder.
- While a project opens, you see Cursive's layout with a spinner where the project appears, as in Polemic and Binder.
- In the browser, your projects are at `app.scholarkit.app/cursive/projects`. Links and bookmarks to the old address keep working.
- The menu under your avatar is the same in Cursive, Polemic, Binder and on your Scholarkit home page. It shows your plan, the storage you use, how much of today's cloud compile time you've used and your active review links, with **Upgrade to Plus** on Free and **Upgrade to Pro** on Plus.
- Starting a project looks the same in Cursive, Polemic and Binder: one card with the name, templates as tiles and **Create**. Pick **Blank**, one of four templates or **More templates…** for all of them, on the web and in the desktop app. In the browser the page only makes projects; your projects are on your Scholarkit home page, where you can also rename and delete them. In the desktop app, your recent projects stay under the card.
- The desktop app's **Notes**, **Presentation** and **Tutorial** choices are now **Blank**, **Lecture slides** and the new **Tutorial** template: one lesson with an explanation and a quiz.
- Type `@arXiv:1706.03762` or `@PMID:31452104` to cite a preprint or an article by its arXiv or PubMed ID, as you can with a DOI or an ISBN.
- Looking up a DOI, an ISBN, an arXiv or a PubMed ID now goes through your Scholarkit account, so it needs you to be signed in. Cursive no longer contacts Crossref, Open Library and the other sources itself.
- Site themes come with Plus and Pro. On Free, **Publish** shows the other five themes with a Plus badge and publishes with the Cursive theme. A site published with another theme keeps it until you publish it again.

## 0.4.0 (2026-11-24)

- The plans are now Free, Plus and Pro, with a student price on Plus. Learner accounts and grading on your published sites come with Pro.
- When something goes wrong, Cursive sends us an error report so we can fix it: what failed and where in its code, never your text, file names or email address. In the desktop app, turn it off under **Settings**, in **Error reports**.
- In the desktop app, your Zotero cloud key stays inside the app and goes only to zotero.org. A link that could run code instead of opening a page, mail or Zotero shows as plain text, in footnotes too.
- In the browser, **Scholarkit home** on the list of projects opens your Scholarkit home page. It lists everything in your account, from Binder, Polemic and Cursive, in one place.

## 0.3.1 (2026-11-22)

- The desktop app keeps itself up to date. It checks for a new version when it starts and once a day, downloads it in the background and shows **Update ready**. Choose **Restart now** to install it; your work is saved first. **What’s new** lists the changes. Turn the check off, or check now, under **Settings**, in **Updates**. This version is the last one you download by hand.
- Share a project with others: click Share in the header, enter their email address and choose "Can edit" or "Can read". They get an email with a link to join. As the owner you change someone's role, remove them or cancel an invite in the same dialog; someone you invited sees who is in the project and can leave it. In the desktop app, sync the project to your account first.
- Work on a page together in your browser: changes others make show up as they type, without moving your caret. Their carets and selections show in the page in their color with their name, and the faces of who has the project open show in the header. The desktop app brings others' changes in when it syncs.
- Export a page, a presentation or the whole project as PowerPoint, Word or HTML, next to PDF. Pick the format in the **Export** dialog; Cursive remembers it.
- PowerPoint: each slide becomes a slide with text you can edit, in the same layout, with its speaker notes in PowerPoint's notes. The whole project gives a ZIP file with a PowerPoint file for each presentation.
- Word: headings, lists, tables, images, footnotes and the reference list in Word's own styles, and equations as pictures. A project starts with its contents, and each page starts on a new page.
- HTML: one file that opens in any browser, offline, with the images and typefaces inside it.
- Save a PDF straight to a file, with no print window: choose A4 or Letter for pages, and slides keep their own size. In your browser the PDF comes as a download, made by the server, so sign in first. **Print…** in the **Export** dialog still opens the print window, to print on paper.
- Fixed: the sign-in dialog said **Sign in to Polemic**. It now says **Sign in to Scholarkit**.
- Fixed: Cursive reads and writes only the folders you open as projects, so a page can't make it touch any other folder on your computer.

## 0.3.0 (2026-11-14)

- Start a project from a template: lecture notes, lab report, literature review, research paper, thesis outline, reading notes, conference talk, lecture slides, thesis defense or course module. Pick one with "Start from a template…" on the start screen of the desktop app, or "From a template…" in your browser. The project gets the template's pages, with placeholder text to write over.

## 0.2.0 (2026-11-13)

- Cite a work from Zotero: type `@` in a page and pick it from the Zotero app on your computer or your library at zotero.org. Click a citation to add the pages you cite.
- See the works a page cites in a reference list at its end, in APA style. Add one with `/bibliography`, and remove a work no citation names any more.
- Keep working without Zotero: each work is copied into the page, as a `bibliography` block in its Markdown.
- See when a work changed or was deleted in Zotero, on its citation and in the reference list, and update it from Zotero or keep your copy.
- Connect the Zotero app or a zotero.org library in Settings, with the gear in the header. In the desktop app the zotero.org key is kept in your system's credential store.
- Published sites and PDF exports show citations and the reference list in APA style.
- Add a footnote from the `/` menu, the selection toolbar or with Cmd/Ctrl + Alt + F, or type `^[a note]`. Write the note in the field under its number, with bold, italic, links and `@` citations.
- See a page's footnotes numbered and listed under it. On a slide they sit at the bottom and are numbered per slide. Click a note in the list to change it.
- Footnotes are kept in the Markdown where they are cited, as `^[The note.]`. Numbered notes (`[^1]`) written in other tools are read and become inline notes.
- PDF exports and published sites list a page's footnotes at its end, and a slide's at its bottom.
- Add an image or a file from the `/` menu, or drop or paste it on a page. It is copied into the project's `attachments` folder and written as a Markdown image or link, so other tools show it too.
- Click a file on a page to open it in the app your computer opens it with. In the browser it downloads.
- Sync carries images and other files too, not only pages, and published sites and PDF exports show the images.
- Link to another page: type `[[` and pick it, or add a new page from the menu. A link is written `[[Page title]]`, as Obsidian and other wiki tools read it, and links to a page follow it when it gets another title or moves.
- See the pages that link to a page under it, with the line that links, on the page and on its published site.
- Search every page of a project from the sidebar or with Cmd/Ctrl + Shift + F. Results show where the text is, and open the page with it marked.
- Find text in a page with Cmd/Ctrl + F, in Visual and in Markdown mode, and replace one match or all of them.
- See a page's earlier versions with the history button in the header: Cursive keeps a snapshot while you write, at most every 10 minutes, or each hour for a project in your account. Compare one with the page now and restore it; the page as it was is kept as a snapshot.
- Pick a citation style for a page in its reference list: APA, Chicago (author-date), Harvard, IEEE, MLA or Vancouver. IEEE and Vancouver number the works in the order the page cites them. The style is kept in the front matter as `csl: ieee`, as Pandoc reads it, and published sites and PDF exports use it too.
- Number figures, tables and equations. Turn on "Numbered figure" under an image, add a caption under a table with `/table caption`, or turn on "Numbered equation" under an equation. Its number shows on the page and counts itself as you move things.
- Refer to a figure, table or equation: type `@` and pick it, and the text reads "Figure 2". It is written `@fig-scores` with the ids as Quarto and pandoc-crossref write them: `{#fig-scores}`, `: Caption {#tbl-steps}` and `$$ … $$ {#eq-mean}`. Published sites link the reference to the figure.
- Cite from a BibTeX file: add it in Settings and type `@` to pick a work by its key. The desktop app reads the file again on each search, so an export that keeps itself up to date stays current.
- Look a work up by its DOI or ISBN: type `@` and the DOI or ISBN, and pick the work Crossref or Open Library finds.
- Cite from Zotero group libraries: find the groups you are in with the group button of a Zotero source in Settings, and turn on the ones to search.

## 0.1.0 (2026-11-12)

- Write a page in blocks: text, headings, to-do, bulleted and numbered lists, toggle, quote, callout, table, code with syntax colors, equation and divider.
- Type `/` to pick a block from a menu, and type on to filter it.
- Select text to make it bold, italic, underlined, struck through, inline code, highlighted or a link, or to turn its block into another one.
- Hover a block to add a block under it or drag it to another place. Dragging works in the desktop app too.
- Every block is read from and written to Markdown.
- Switch between Visual and Markdown mode with the buttons in the header or Cmd/Ctrl + /. Markdown mode shows the page as its file, with the title in the front matter.
- Keep a project as notes, presentations and folders: the sidebar lists them as a tree, where you add, open, rename and delete them. A note's file is named after its title.
- Right-click the tree to add a note or presentation, or to rename or delete what you clicked.
- Drag notes in the sidebar to put them in your own order, or onto a folder to move them there. The order is kept in each note's front matter.
- Drag the sidebar's edge to make it wider or narrower.
- Click under the last block of a note to write on its last line.
- See and edit a page's properties under its title. They are the front matter of its file: text, a list such as tags, a date, a number, a checkbox or a link.
- Keep your projects in the desktop app as folders in the Cursive folder in your home folder. The start screen makes a new project that starts with notes, a presentation or a tutorial, lists the projects you opened lately, and renames them or moves them to the trash.
- Open any other folder on your computer as a project with Open folder. Each page is a Markdown file in it, saved as you type, and a page or folder you delete moves to the trash.
- Rename a project by selecting its name at the top of the sidebar. In the desktop app its folder gets the same name.
- Sign in to your Polemic account in the desktop app, with the Sign in button. The sign-in happens in your browser, and Cursive keeps it in your system's credential store.
- Sync a project folder to your account. Changes travel both ways, also the ones you made offline, and two changes to the same page are both kept.
- Select your avatar in the desktop app to see who is signed in, sync the open project or stop syncing it, open your account page, or sign out.
- Open a project from your account on another computer. It gets a folder in your Cursive folder.
- Publish a project as a site with the Publish button: choose its address, publish again to bring it up to date, or unpublish it.
- Open and edit your projects in a browser, at `/cursive` on the Polemic server. What you type is saved to your account as you type.
- Make a presentation with the Add presentation button in the sidebar. The sidebar lists its slides under it, as it lists the pages in a folder: select one to work on it, drag it to another place, or delete it. Close the presentation with its arrow to hide them.
- Write each slide as a 16:9 page of blocks, with a layout (title, title and content, big number or quote) and speaker notes. Type a divider to start the next slide.
- See when a slide holds more than fits, and split it into two slides or make its text smaller.
- Present a presentation full screen with the Present button. The arrow keys and a click move between slides, and Esc ends it.
- A presentation is one Markdown file: slides between dividers, with a slide's layout in a `slide` code block and its notes in a `notes` code block.
- Add a quiz to a page from the `/` menu: a question, its options, which ones are correct, points, attempts and an explanation. In Markdown it is a `quiz` block with YAML inside.
- Add an assignment to a page from the `/` menu: a title, instructions, points and a due date. In Markdown it is an `assignment` block with YAML inside.
- Publish pages with quizzes or assignments as a tutorial: readers check their answers, see their points and mark pages as complete. Their progress is kept in their browser, and the correct answers stay on the server until a quiz is answered.
- Let readers of a tutorial sign in with a Polemic account to keep their progress in their account and hand in assignments as text. This needs a paid plan on the author's side.
- See who signed in to your tutorial from Publish → Learners: their completed pages, quiz points and handed-in work.
- Give a published site a theme in the Publish dialog: Cursive, Journal, Plum, Blueprint, Midnight or Poster. A theme sets the colors, typefaces and shapes of every page, slide and quiz.
- Add more tutorial blocks from the `/` menu: learning goals, key terms, a video, before and after, fill in the blanks, put in order, an exercise with a hint and a model answer, and flashcards. In Markdown each is a block named after it (`goals`, `terms`, `video`, `compare`, `blanks`, `order`, `exercise`, `flashcards`) with YAML inside.
- Give an assignment a rubric: criteria with points that add up to the assignment's points. Tick "Learners can add a file" to take a file next to the text.
- Grade handed-in work from Publish → Learners: give points per criterion of the rubric, or one score, and write feedback. The learner sees the grade on the page. Save a file a learner handed in from the same place.
- Cursive has its own icon, an asterisk on a page, and rust as its color in the app and on published sites with the Cursive theme.
- Export a page, a presentation or the whole project as a PDF with the Export button or Cmd/Ctrl + P. Cursive opens the print window, where you choose “Save as PDF”.
- A presentation becomes a PDF with one slide per page, or with speaker notes: the slides on paper with their notes under them. A whole project starts with a list of its pages, and each page starts on a new sheet.
- Tutorial blocks are printed as a handout: questions without their answers, hints and explanations.
- Rename a page or a presentation by double-clicking it in the sidebar.
- The desktop app on macOS has no title bar: the sidebar and the page use that space, and you drag the window by the top of either.
