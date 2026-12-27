// Keep the source UI pack intact. Publish only the services available for this release.
import {monthlyImageAllowance} from '../backend/policy.mjs';

const privacy = [
  ['Who handles your information', 'mileschen, an individual based in mainland China, operates dreaminterpretation.online for adults aged 18 and over in Brazil, Europe and the United States. Use the privacy option in the Contact form to reach the operator.'],
  ['Your dream notes', 'The dream box and dictionary search run in your browser. This release does not send your dream to our server or an AI service. The sample reading is a fixed example. Clear the box or close the tab to remove your notes. Avoid identifying or sensitive details.'],
  ['Contact requests', 'When you submit the contact form we store the category, email address, message, time and a visitor identifier to handle your request. Do not include private dreams, medical information, payment details or passwords.'],
  ['Hosting and access', 'Cloudflare delivers the site and hosts the support database. It processes connection information such as IP addresses to deliver and protect the service. Data can be processed outside your country, including in the United States. The operator in mainland China can review support requests.'],
  ['Storage and retention', 'When you use the support service, a visitor cookie lasts up to 90 days. We use a keyed identifier to limit repeated submissions. Daily cleanup removes rate counters older than a day and support requests older than 30 days from the active database. Infrastructure logs and backup copies follow the hosting provider’s retention schedule.'],
  ['Optional analytics', 'With your permission, Google Analytics 4 and Ahrefs Web Analytics measure visits and interactions on public dictionary articles and guides. Microsoft Clarity creates heatmaps and session recordings of clicks and scrolling on those pages. These services receive public page addresses and device and connection information, which can include IP addresses. Google and Microsoft may store identifiers in cookies. Processing may take place outside your country. We keep analytics off by default and do not use them for targeted advertising. These tools do not run on the dream editor, dictionary search, private readings, journal, account, payment, gallery or map pages. Change your choice under Cookie settings at any time. We store your choice in this browser until you change it or clear site data. We respect Global Privacy Control.'],
  ['Privacy requests', 'Use Contact to request access, correction, deletion or a copy of your information, or to object to or restrict processing. We may ask you to verify the email used for a request. You may also contact your local data protection authority.'],
  ['Purpose and updates', 'We use the information you provide to respond to you and protect the site against abuse. Where applicable, we rely on our legitimate interests in providing support and securing the service, or a legal obligation to respond. We will update this notice before adding new data uses.'],
];
const terms = [
  ['Who can use this site', 'This service is operated by mileschen, an individual based in mainland China. It is intended for people aged 18 and over in Brazil, Europe and the United States.'],
  ['Dream meanings', 'Dictionary entries, guides and examples offer ideas for personal reflection. They cannot diagnose a condition or predict the future. Consider what a symbol means in your own life.'],
  ['Your content', 'You keep your rights to your writing. Dream notes are processed in the browser. Send only information you are entitled to share through Contact. We use those messages to handle requests.'],
  ['Availability', 'The dictionary, guides, symbol matching and example reading are free. Personal AI readings, accounts and paid subscriptions are not open in this release. You cannot be charged here.'],
  ['Cancellations and refunds', 'There are no paid orders or renewals in this release. If you see an unexpected charge, use Contact and include only the date and reference. Never send a card number. Nothing here limits mandatory rights, including applicable withdrawal and refund rights.'],
  ['Acceptable use', 'Do not interfere with the service, try to access another person’s information or send unlawful, harmful or unsolicited material.'],
  ['Questions and changes', 'Contact the operator using the Contact form. Material changes to these terms will be published here with an updated effective date. Your mandatory local consumer rights remain in effect.'],
];
function policyPage($,sections) {
  $('main .note').removeClass('bad').text('Effective December 26, 2026');
  const aside=$('.reader aside').empty(), article=$('.reader article').empty();
  sections.forEach(([heading,text],i)=>{
    aside.append($('<a>').attr('href','#s'+i).text(heading));
    article.append($('<h2>').attr('id','s'+i).text(heading),$('<p>').text(text));
  });
  article.append('<p><a href="mailto:support@dreaminterpretation.online">support@dreaminterpretation.online</a></p><a href="/contact">Contact</a> · <a href="/?view=cookies">Cookie settings</a>');
}

export function preparePublicScreen($,id,routes,settings) {
  const ai=settings.DREAM_AI_ENABLED==='1';
  const google=settings.DREAM_GOOGLE_ENABLED==='1';
  const art=google && settings.DREAM_ART_ENABLED==='1';
  const checkout=settings.DREAM_CHECKOUT_ENABLED==='1';
  $('form').attr('action',routes[id].path);
  $('input[type=email]').removeAttr('value');
  if (id==='privacy'||id==='terms') {
    const sections=[...(id==='privacy'?privacy:terms)];
    if (ai && id==='privacy') {
      sections[1]=['Your dream and AI processing','Your first reading requires no sign-in. When you submit a dream with your consent, our server sends your dream to DeepSeek in China for an AI reading. Unlocking an existing full reading does not resend your dream. If an older preview only has an opening, completing it with your consent sends the original dream and opening to DeepSeek again. This may involve a transfer outside your country, where data protections can differ. Leave out names, contact details, health information and other sensitive data. The example and dictionary work without sending your dream to DeepSeek.'];
      sections[4]=['Storage and retention','Cloudflare hosts our database. A visitor cookie lasts up to 90 days to check access and limit free readings. Unsaved dreams and readings are available for 24 hours in the same tab or in your linked account. Deleting them clears the content but keeps a usage record for allowance checks. A daily job clears expired dream text and readings from the active database within another 24 hours. It removes anonymous request records, including token counts, after 90 days, keyed rate counters after a day and support messages after 30 days. Provider logs and backups follow separate schedules.'];
      sections.push(['Age and AI consent','AI readings are for adults aged 18 or older. When you submit a dream for an AI reading or preview, you agree to send it to DeepSeek in China for interpretation. Typing a draft or browsing the dictionary does not send it to DeepSeek. Guests can withdraw consent in the dream editor for the current tab. When signed in, we remember your choice for your account in this browser, even after sign-out. To withdraw it for future requests, open Account → Privacy & AI consent and select Withdraw AI consent. Contact us to request deletion. DeepSeek may retain inputs and outputs under its own terms.']);
    }
    if (ai && id==='terms') {
      sections[2]=['Your content','You keep your rights to your writing. Only submit text you can share. We process it with DeepSeek to generate a reading. AI can make mistakes. Use the result for reflection only. Avoid sensitive or identifying details.'];
      sections[3]=['Availability','One complete AI reading is free per visitor, subject to daily capacity. Results are available in the same tab for 24 hours. Dictionary entries, guides and the sample remain free. Accounts and subscriptions are not open.'];
    }
    if (google && id==='privacy') {
      sections.push(['Google sign-in','Sign in with Google for another reading, to create artwork or to use your journal. When you sign in, we use your verified email and a hashed identifier based on your Google account ID to create and secure your account, carry over your free reading and image usage and respond to support requests. Google handles authentication. We do not send your dream to Google, access your mail or retain Google tokens.']);
      sections.push(['Account storage','Cloudflare hosts account data. Our operator in mainland China can access account data to support the service. A sign-in cookie lasts up to seven days and a temporary security cookie up to 30 minutes. Signing in links recent guest readings in this browser to your account. The same 24-hour access and daily text cleanup apply. We keep your email, account identifier and successful use records while your account is active. To request account deletion, select Privacy request under Contact.']);
    }
    if (google && id==='terms') sections[3]=['Availability','Your first full interpretation requires no sign-in. Signing in links your recent usage to the account and does not grant another free reading. One free AI reading is available subject to daily capacity. Results are available in this tab or your linked account for 24 hours. Paid subscriptions are not open.'];
    if (google && id==='privacy') {
      sections[sections.length-1][1]=sections[sections.length-1][1].replace('cleanup apply.','cleanup apply to unsaved readings.');
      sections.push(['Returning to a reading','For your first full reading you can save it in your private journal or choose 24-hour access. When you submit your second dream for a preview, we save the original and preview privately in your account until you delete them. You can reread them for free on the homepage without another AI request. A completed preview moves to your journal. Sign out on shared devices. Delete a preview from the reading or delete a saved report from your journal.']);
      sections.push(['Private dream journal','Saving a reflection or creating art saves the dream and reading in your private journal. You can turn on automatic saving for new full readings and switch it off at any time. We keep saved dreams, dates, titles, readings, mood tags, favorites and private reflections until you delete them. Private monthly reviews match words against our dictionary without an external AI request. Your downloaded files remain on your device. You can edit or delete each reflection. We do not send reflections to AI services or include them in the gallery. Only you can open your journal on the site. Our operator may access stored information to provide support or maintain the service. Writing or editing an entry does not send it to DeepSeek. If you request an interpretation from a journal entry, we attach the result to it. Editing the entry leaves earlier readings and their original text intact. Deleting the entry removes the text and linked readings from the active database. We keep usage records without the dream text to enforce limits. Backups follow the hosting provider’s retention schedule.']);
    }
    if (google && id==='terms') {
      sections[3][1]=sections[3][1].replace('Results are','Unsaved results are');
      sections.push(['Private journal','You can write, search, edit, revisit and delete journal entries for free with your account. Members can request new AI readings, including reinterpretations, without a monthly reading limit. You can revisit saved readings at any time.']);
    }
    if (art && id==='privacy') sections.push(['Private dream art','When you choose to create art and agree to processing, we send a prompt based on your dream description to Cloudflare Workers AI for a free image, or fal.ai for a member image. We do not include your account email or interpretation. Leave identifying and sensitive details out of the description. Processing can take place outside your country. We request inline output and disable fal request-history payload storage. Provider operational records may be retained. Sign in before creating artwork. We store the illustration privately with its journal entry on Cloudflare until you delete the entry. Deletion removes the image from active storage. We retain credit and request records without the image or dream text. Downloads on your device are yours to manage.']);
    if (checkout && id==='terms') {
      sections[3]=['Membership and automatic renewal','Membership costs US$4.99 per month or US$39.99 per year, including applicable taxes. Monthly billing starts immediately. Your first annual subscription includes one 7-day free trial per account. Stripe collects your payment method at checkout. Cancel in Account → Billing before the trial ends to avoid the first US$39.99 charge. Subsequent annual subscriptions start at full price. Membership renews automatically each month or year until you cancel. Both plans include unlimited dream readings and 30 images per membership month. The trial and first paid month share 30 images. Image credits reset one calendar month after the first scheduled charge and monthly thereafter. Unused credits expire at reset.'];
      sections[4]=['Cancellations and refunds','Open Account, then Billing, to turn off renewal before the next charge. Access continues to the end of the paid term. Cancellation does not issue a refund. To request a refund, use Billing or Contact and provide the order reference. Do not send card details. Mandatory consumer rights, including applicable withdrawal and refund rights, are unaffected.'];
    }
    if (checkout && id==='privacy') sections.push(['Subscription payments','Stripe handles checkout, payment details, invoices and subscription management. We send your account email, plan and order reference to Stripe. We keep payment references, consent records, billing periods and status to provide access and handle billing enquiries. We do not send dream content to Stripe or store card numbers. Billing records may be retained to meet accounting and legal obligations.']);
    if(art && id==='terms'){
      sections.push(['AI illustrations','Illustrations are private by default. Your first full AI interpretation is free without signing in. Sign in with Google for your first free illustration. Both are subject to capacity. Successful generation uses the image credit even if you do not save it. Deletion does not restore credits. Sensitive scenes may be simplified or declined.']);
      sections.push(['Reading previews','After your first free reading, you can preview one more interpretation while signed in. Your second dream and preview stay in your account and are free to revisit until you delete them. Only completing the preview requires an active membership. Older temporary previews and temporary readings expire after 24 hours. Expiration and deletion do not reset either limit.']);
      sections.push(['Sharing in Dream Art and Dream Map','Share only dreams, artwork and details you have the right to publish. Do not include personal information, explicit or violent material, harassment or spam. Only the fields you approve in the preview may be published. By sharing you allow us to display them in the places you select and on a shared detail page until you withdraw. People may keep copies. You can stop sharing in your journal or My artwork. Changing your journal does not change a shared copy. Deleting a journal entry also removes its shared copies.']);
      sections.push(['Community review','We automatically check submissions and may hold them for review. Report a public work from its page or contact support about an issue. Reports from two different accounts temporarily hide a work. We can restore or remove reported works. Contact support if you think a decision was a mistake.']);
    }
    if(art && id==='privacy'){
      sections.push(['Public artwork and dreams','Sharing is off by default. We publish the title and only the details and images you select. Dream Map requires a country or region you choose. Each country has a single display point. We do not request GPS coordinates. Private reflections are never included. These can include your dream text, interpretation, symbols, themes and country or region. Your account name and email are not displayed. We use automatic rules and human review to handle submissions and reports. Likes and reports are linked to your account internally. Two independent reports hide a post pending review. You can withdraw from either destination. Both use the same public detail page. Stopping all sharing removes that page, likes and reports. We keep the first map publication date and moderation holds with the journal entry to prevent abuse. The private original stays in your journal.']);
    }
    // Append the regional notices so existing links (including #s1 and #s4) remain stable.
    if(id==='privacy') sections.push(['Privacy rights in Brazil','Under Brazil’s LGPD, you can ask whether we process your data, request access or correction, and ask who receives it and about international transfers. Where applicable, you can request portability, anonymization, blocking or deletion, object to processing, withdraw consent or request a review of a solely automated decision affecting you. Some records must be kept by law. Use Contact or email support@dreaminterpretation.online. If we do not resolve your request, you can petition Brazil’s data protection authority (ANPD). Keep a copy of your request.']);
    if(checkout && id==='terms') sections.push(['Right of withdrawal in Brazil','If Article 49 of Brazil’s Consumer Protection Code applies to your online subscription, you can withdraw within seven days of signing the contract or receiving the service, as applicable, and receive a full refund of amounts paid. Use Contact or email support@dreaminterpretation.online to say you wish to withdraw. Include the order reference if available, never your card details. This right is separate from the free trial and from turning off automatic renewal.']);
    policyPage($,sections);
    if (checkout && id==='privacy') $('.reader article').append('<p><a href="https://stripe.com/privacy" rel="noreferrer">Stripe Privacy Policy</a></p>');
    if (art && id==='privacy') $('.reader article').append('<p><a href="https://developers.cloudflare.com/workers-ai/platform/data-usage/" rel="noreferrer">Cloudflare Workers AI data use</a> · <a href="https://fal.ai/privacy" rel="noreferrer">fal Privacy Policy</a></p>');
    if (ai && id==='privacy') $('.reader article').append('<p><a href="https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html" rel="noreferrer">DeepSeek Privacy Policy</a></p>');
  }
  if (id==='privacy') $('main article').append('<p><a href="https://policies.google.com/privacy" rel="noreferrer">Google Privacy Policy</a> · <a href="https://privacy.microsoft.com/privacystatement" rel="noreferrer">Microsoft Privacy Statement</a> · <a href="https://ahrefs.com/privacy" rel="noreferrer">Ahrefs Privacy Policy</a></p>');
  if (id==='cookies') $('main p').first().text('Essential storage protects your session and keeps drafts in this tab. With permission, Google Analytics 4 and Ahrefs measure visits to public articles. Microsoft Clarity records clicks and scrolling for heatmaps and session replay. These tools stay off on dream forms, searches and private pages. You can change your choice at any time.');
  if (id==='contact'||id==='contact-privacy') {
    $('form textarea').empty().attr('maxlength','2000');
    $('main .note div').text('For adults 18+. This form sends your email and message to the site operator. See the Privacy Policy for details.');
    $('main').append('<p>Prefer email? <a href="mailto:support@dreaminterpretation.online">support@dreaminterpretation.online</a></p>');
  }
  if (id==='received') $('main p').text('Your message has been saved for review.');
  if (id==='cookie-confirm') $('main p').text('You can change your choice at any time.');
  if (google) {
    $('header a[data-target=journal]').attr({href:'/account','data-target':'signin'});
    if (id!=='home') $('header [data-target=signin]').text(id==='result'?'Sign in':'Account');
    if (id!=='result') $('a[data-target=save-signin]').remove();
    else $('a[data-target=save-signin]').attr('href','/account?next=save');
    if (['journal','journal-empty','new','entry','edit-entry','delete-entry'].includes(id)) {
      $('main').addClass('journal-screen');
      $('main nav.tabs').remove();
      $('header [data-target=signin]').attr('aria-current','location');
      $('#list').empty();
      $('#query').attr({type:'search',autocomplete:'off'});
      if (id==='journal' || id==='journal-empty') {
        $('main .lead').text('Your private space for dreams, saved readings and reflections.');
      }
      if (id==='journal') {
        $('.find').after('<div class="journal-filter"><label><input id="with-readings" type="checkbox"> With interpretations</label><span id="journal-count" role="status"></span></div>');
      }
      if (id==='journal-empty') {
        $('main > [data-target=new]').remove();
        $('.panel h2').after('<p>Write a dream here for free, or choose “Save to my journal” on a full reading.</p>');
      }
      if (id==='new' || id==='edit-entry') {
        $('main input').removeAttr('value');
        $('main form').attr('autocomplete','off');
        $('main input[type=date]').attr('type','text');
        $('main input[type=text]').attr('spellcheck','false');
        $('main textarea').empty().attr({maxlength:2000,spellcheck:'false','aria-describedby':'journal-limit'});
        $('main form').removeAttr('data-next');
        $('main h1').after('<p class="journal-note">Private to your account. Writing here is free and does not send your dream to AI.</p>');
        $('main form label').last().after('<small id="journal-limit"></small>');
        if (id==='edit-entry') $('main h1').text('Edit dream');
      }
      if (id==='entry') {
        routes.entry.title='Private dream · Dream Journal';
        $('main').prepend($('<a class="journal-return">← Back to journal</a>').attr('href',routes.journal.url));
        $('main h1').text('Dream entry');
        $('main .eyebrow,main .lead').empty();
        $('main blockquote').remove();
        $('main [data-target=saved]').replaceWith('<section id="reading-history" hidden></section>');
        $('main [data-target=result]').prev('p').addClass('journal-note');
      }
      if (id==='delete-entry') {
        $('main .lead').empty();
        if (art) $('main .lead + p').text('This permanently deletes the dream, its reflections, saved interpretations and all its images. Used credits will not be restored.');
        $('main [data-target=deleted]').replaceWith('<button type="button" class="button danger" data-target="deleted">Delete dream</button>');
      }
    }
    if (id==='saved') {
      $('main .eyebrow').text('Private reading');
      $('main h2 + p,main blockquote').empty();
      $('main [data-target=home]').attr({href:routes.journal.url,'data-target':'journal'}).text('Dream Journal');
    }
    if (id==='signin') {
      routes.signin.title='Account · Dream Interpreter';
      $('header a[data-target=signin]').attr({'href':'/dream-guides/how-to-interpret-dreams','data-target':'how-to-interpret-dreams'}).text('Guide');
      $('main').addClass('google-account').html(`
        <section class="account-panel">
          <h1>Sign in</h1>
          <p class="lead">Open your private dream journal and revisit saved readings.</p>
          <div id="login-status" role="status" aria-live="polite"></div>
          <button disabled type="button" id="google-login"><img src="/google-signin.png" width="234" height="52" alt="Sign in with Google"></button>
          <a class="guest-link" href="/#interpret">Continue as a guest <span aria-hidden="true">→</span></a>
          <details class="login-info">
            <summary>What gets linked to my account?</summary>
            <p>Signing in links recent readings and images in this browser to your account. It won’t reset your free credits.</p>
            <p>We use your verified email and Google account ID. Your dream is never sent to Google.</p>
          </details>
        </section>
        <div class="account-legal">
          <span>18+ only</span><a href="/privacy-policy">Privacy Policy</a><a href="/terms">Terms of Service</a>
        </div>
        `);
    }
  } else if (settings.DREAM_EMAIL_ENABLED!=='1') {
    $('header a[data-target=signin]').attr({'href':'/dream-guides/how-to-interpret-dreams','data-target':'how-to-interpret-dreams'}).text('Guide');
    if (id==='signin') $('main').html('<h1>Sign-in is not open yet</h1><p class="lead">Explore the dictionary and guides without an account.</p><a class="button gold" href="/dream-dictionary">Explore the dictionary</a>');
    $('a[data-target=save-signin]').remove();
  }
  if (checkout && ['billing','monthly','annual','pending-monthly','pending-annual','left'].includes(id)) {
    $('main').empty().addClass('narrow').append('<p role="status">Loading billing information…</p>');
    routes[id].title='Membership and billing · Dream Interpreter';
  }
  if (checkout && ['plans','plans-used','plans-active'].includes(id)) {
    $('.tiers section').slice(1).each((_,tier)=>{
      $(tier).find('li').first().text('Unlimited dream readings');
      if(id!=='plans' && art)$(tier).find('ul').append(`<li>Generate ${monthlyImageAllowance} dream images per month</li>`);
    });
    if(id!=='plans'){
      $('main .lead').text('Both paid plans include unlimited dream readings and 30 dream images per month.');
      $('main p').filter((_,item)=>$(item).text().includes('30 interpretations refresh')).text('You can request unlimited readings while your membership is active. Image credits reset each membership month.');
      $('main details').each((_,item)=>{
        const question=$(item).find('summary').text();
        if(question==='How often do I get more interpretations?'){
          $(item).find('summary').text('When do image credits reset?');
          $(item).find('p').text('Image credits renew each membership month. You can see the reset date in your account.');
        }
        if(question==='Will I be charged again if I run out?')$(item).remove();
      });
    }
  }
  if (checkout && id==='paywall') {
    $('.hero .panel p').text('You’ve used your free reading. Membership includes unlimited dream readings.');
  }
  if (checkout && id==='exhausted') {
    $('.hero .panel h2').text('Ready for your next dream?');
    $('.hero .panel p').text('Open the interpreter to see your current reading options.');
  }
  if (checkout && id==='active') {
    $('main p').filter((_,item)=>$(item).text().trim()==='30 AI interpretations every month').text('Unlimited dream readings');
  }
  if (id==='plans') {
    $('main h1').text('Membership plans');
    $('main .lead').text('The dictionary and guides are free. Paid plans are coming later. No payments are being taken.');
    $('.tiers').nextAll().remove();
    $('.tiers section').first().find('ul').html('<li>Dream Dictionary and guides</li><li>Private, in-browser symbol matching</li><li>Example interpretation</li>');
    $('.tiers a[data-target=home]').attr('href','/dream-dictionary').text('Browse the dictionary');
    if (ai) {
      $('.tiers section').first().find('ul').html('<li>One complete AI interpretation</li><li>Private dream journal with an account</li><li>Dream Dictionary and guides</li>');
      if (art) {
        $('.tiers section').first().find('ul').append('<li>Create one free dream image after sign-in</li>');
        $('.tiers section').slice(1).find('ul').append('<li>Generate '+monthlyImageAllowance+' dream images per month</li>');
      }
      $('.tiers a[data-target=home]').attr('href','/#interpret').text('Try a free interpretation');
    }
    if (checkout) {
      $('.tiers [data-target=annual]').closest('section').find('.amount + p').text('7 days free for first-time annual members. Then US$39.99 per year until canceled.');
      $('main .lead').text('Choose monthly or yearly billing. Both include unlimited dream readings and 30 dream images per month.');
      $('.tiers a[data-target=annual],.tiers a[data-target=monthly]').replaceWith((_,el)=>'<button type="button" data-target="'+$(el).attr('data-target')+'" class="button gold" disabled>Checking availability…</button>');
      $('main').append('<p id="refunds">Prices in USD include applicable taxes. Membership renews automatically until canceled. Unused image credits expire monthly. Daily site capacity may temporarily limit generation. <a href="/terms#s4">Cancellations and refunds</a></p>');
    } else {
      $('.tiers a[data-target=annual],.tiers a[data-target=monthly]').replaceWith('<span class="button">Coming soon</span>');
      $('main').append('<p id="refunds">Planned prices in US dollars. Paid memberships are not yet available. <a href="/terms#s4">Cancellations and refunds</a></p>');
    }
  }
  if (ai && id==='home') {
    $('#dream').attr('maxlength','2000');
    $('#hint').text('Leave out names, addresses and sensitive details.');
    $('#example span').text('View example');
    $('#interpret [type=submit]').attr('aria-describedby','deepseek-consent').before(
      `<div class="ai-consent" id="deepseek-consent"><a href="/privacy-policy#s1" target="_blank" rel="noopener">Submitting sends your dream to DeepSeek in China. Privacy</a></div>`);
    $('.notice').html('Your first full reading is free<small>No sign-in or card required.</small>');
    $('.step p').last().html('Follow a symbol into the dictionary or sign in to save the dream to your <a href="/account?view=journal">private journal</a>.');
    if (art) $('.step p').last().html('Create an illustration right from your reading or explore <a href="/dream-art">Dream Art</a>. Sign in to create your first image for free.');
    $('details').each((_,el)=>{
      if ($(el).find('summary').text().includes('for free')) $(el).find('p').text('Yes. Your first full interpretation is free. No sign-in or payment details required.');
      if ($(el).find('summary').text().includes('Who can see')) $(el).find('p').text('Your draft stays in this tab. When you request an interpretation, we send the text to DeepSeek in China. You can save the reading in your private journal until you delete it. Avoid identifying or sensitive details.');
    });
  }
  if (ai && id==='result') {
    $('main .eyebrow').text('Example reading');
    $('main [data-target=home]').text('Back to the interpreter');
  }
  if (!ai) {
    if (id==='home') {
      routes.home.title='Dream Interpreter – Explore Dream Symbols and Meanings';
      routes.home.description='Explore your dream with a private symbol search, a sample reading and practical guides to dream meanings, emotions and recurring themes.';
      $('h1').text('Dream Interpreter');
      $('.hero .subtitle').text('Explore the symbols in your dreams');
      $('.step p').last().text('Look up a symbol in the dictionary. Write down the questions you want to revisit.');
      $('#hint').text('Try a symbol, scene or feeling. Leave out names and identifying details.');
      $('#dream').attr('maxlength','2000');
      $('button[type=submit]').contents().filter((_,n)=>n.type==='text').last().replaceWith('Explore my dream');
      $('.notice').html('Free symbol search · Personal AI readings are not available yet.<small>Your text stays in this tab. <a href="/privacy-policy">Privacy Policy</a></small>');
      $('details').each((_,el)=>{
        const question=$(el).find('summary').text();
        if (question.includes('AI interpretation')) $(el).remove();
        if (question.includes('for free')) $(el).find('p').text('Yes. Type a few words to find relevant dictionary entries and reflection prompts, or open the sample reading.');
        if (question.includes('Who can see')) $(el).find('p').text('Your notes stay in this browser tab. Clear the box when you finish, especially on a shared device.');
      });
    }
    $('p').filter((_,e)=>$(e).text().includes('with AI.')).text('Write down the scene and explore related symbols in the dictionary.');
    $('a[data-target=home]').each((_,e)=>{if ($(e).text().trim()==='Interpret my dream') $(e).text('Explore my dream');});
    if (id==='result') {
      $('main h1').text('A train station dream');
      $('main .lead').first().text('A sample reading of the train dream. It uses no text from your notes.');
      $('main .eyebrow').text('Example reading');
    }
  }
}
