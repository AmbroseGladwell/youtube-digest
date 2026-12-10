import { Routes } from "../../../app/Routes.js";
import { LegalPage, type LegalSection } from "../LegalPage/LegalPage.js";
import { legalIdentity } from "../legalIdentity.js";

export const TERMS_UPDATED_ON = "2026-12-09";

const { service, operator, country, contactEmail, governingLaw, minimumAge } = legalIdentity;

const contact = <a href={`mailto:${contactEmail}`}>{contactEmail}</a>;

// The product facts these rest on: docs/features/legal-pages.md, "What the terms say".
const sections: readonly LegalSection[] = [
  {
    id: "what-this-is",
    heading: "What this is",
    body: (
      <>
        <p>
          {service} turns a YouTube video or an article into a short, blunt overview: what it claims, whether it holds up, and whether you
          should watch or read the original anyway. It can read the overview aloud, keep your overviews in a library that follows you
          between devices, share one with a link, and hand your library to an assistant you connect.
        </p>
        <p>
          The service is provided by {operator}, in {country}. These terms are the agreement between you and us. By creating an account you
          accept them, together with the <a href={Routes.privacy()}>privacy policy</a>, which says what we do with your data. If you don't
          accept them, don't create an account.
        </p>
      </>
    ),
  },
  {
    id: "overviews",
    heading: "Overviews are written by a model, and can be wrong",
    body: (
      <>
        <p>
          Every overview is written by an AI model from a transcript or an article's text. The verdict is meant to be blunt, and the model
          can be wrong about what a video says, misjudge it, or miss what mattered. An overview is a way to decide what to spend your time
          on. It isn't advice, and it isn't a substitute for the original where the original matters to you.
        </p>
        <p>
          The service is provided as it is, and as it is available. We don't promise that an overview is accurate or complete, that every
          video can be summarised, or that the service will always be up.
        </p>
      </>
    ),
  },
  {
    id: "your-account",
    heading: "Your account",
    body: (
      <ul>
        <li>You must be at least {minimumAge} to create an account.</li>
        <li>
          One account per person. An account belongs to the person who controls its email address, and signing in happens through that
          address, so keep it secure. Anyone who can read your email can sign in as you.
        </li>
        <li>Don't share an account, make accounts for other people, or make several accounts to get round a limit.</li>
        <li>
          You can delete your account at any time from Settings › Account & sync, after a code to your address confirms it is you. The
          privacy policy says what is deleted and what is kept.
        </li>
        <li>
          We may suspend or close an account that breaks these terms, is used to attack the service or other readers, or that we are
          required by law to close. Where we can, we will tell you why and give you a chance to put it right.
        </li>
      </ul>
    ),
  },
  {
    id: "your-own-keys",
    heading: "Your own API keys",
    body: (
      <>
        <p>
          You can write overviews on your own API key from Anthropic, OpenAI, Google, DeepSeek, xAI or Mistral, and fetch transcripts
          through a provider you hold a key for. When you do, your device talks to that provider directly. What you send, what it costs and
          what the provider does with it are governed by your agreement with that provider, not by us, and the cost is yours.
        </p>
        <p>
          A key you add stays on the device you added it on. Keep it to yourself: we can't recover a key you lose or revoke one that is
          misused, and we never see it.
        </p>
      </>
    ),
  },
  {
    id: "on-our-key",
    heading: "Overviews on our key, and limits",
    body: (
      <>
        <p>
          Every account can make a number of overviews each month on our own key, and a larger number on a key of its own. The numbers, and
          the daily caps that keep the service safe, are shown in the app with the date they reset. They are allowances, not entitlements:
          we may change them, and we may pause overviews on our key when a day's shared budget is spent. Transcribing a podcast episode that
          has no transcript of its own has an allowance of its own, in hours of audio a month, on the same terms. Once the month's overviews
          are made, a link can be saved with its transcript and its overview made later, up to a number of saves a month shown in the app,
          on the same terms too. Every plan can follow up to 50 feeds (podcasts, blogs and YouTube channels). Following one costs nothing:
          an entry from it counts against the month only when its overview is made.
        </p>
        <p>
          <strong>Asking about an overview.</strong> With an account you can ask questions about a video, podcast episode, article or recipe
          page inside its overview, or across your library or a project. Questions are always answered on our key, within a monthly chat
          allowance of its own that never uses up your overviews, and a daily cap. Chat is counted in usage, not questions: each answer uses
          some of the month's allowance in proportion to what it took to answer, so a question across your whole library uses more than one
          about a single overview, and a library question needs enough left to answer it. Listening to an answer read aloud uses some of the
          same allowance, in proportion to how long it took to read. The app shows the share used and when it resets. The same terms apply:
          they are allowances, not entitlements. An answer comes from the video's or episode's own words, or for an article or a recipe page
          from its overview alone. When they don't cover the question, the answer says so and may add general knowledge, marked as not from
          the source. You can also choose answers from the web, alone or with the overview; such an answer cites the web pages it rests on,
          uses more of the allowance, because searching costs more, and we don't check or answer for what those pages say. Any answer can
          still be wrong, so check anything that matters at the moment or on the page it cites, and treat general knowledge as a starting
          point, not advice.
        </p>
        <p>
          <strong>Paid plans.</strong> Nothing is charged for today. When paid plans are offered, the price, what it buys, how to cancel and
          how refunds work will be set out here and in the app before anything is charged, and these terms will be updated.
        </p>
      </>
    ),
  },
  {
    id: "acceptable-use",
    heading: "What you may not do",
    body: (
      <ul>
        <li>Use the service for anything unlawful, or to summarise content you have no right to access.</li>
        <li>
          Interfere with the service: probe it, overload it, work around a rate limit or a quota, automate sign-in, or send our server
          anything it didn't ask for.
        </li>
        <li>Use a shared link to pass off someone else's video, or an overview of it, as your own work.</li>
        <li>Resell the service, or scrape or copy it for another product.</li>
      </ul>
    ),
  },
  {
    id: "your-content",
    heading: "Your content, and what you let us do with it",
    body: (
      <>
        <p>
          Your overviews, the reasons you save them, your topics and tags, your settings and the About you sentence are yours. We claim no
          ownership of them. So that the service can work, you give us permission to store them, sync them between your devices, render them
          as audio, serve them to an assistant you connect, and, when you share a link, serve the shared copy to anyone who holds it. That
          permission lasts as long as the content is on the service, and ends when you delete it or your account.
        </p>
        <p>
          A video's captions, an episode's transcript and an article's text belong to whoever made them. The service fetches them for you to
          write your overview and keeps them as your own copy, never showing them to another reader or on a shared link. You are responsible
          for only summarising what you are allowed to read.
        </p>
        <p>
          The app, its design, its prompts and its name are ours, and these terms don't give you any right to them beyond using the service.
        </p>
      </>
    ),
  },
  {
    id: "sharing",
    heading: "Sharing a link",
    body: (
      <p>
        A shared link gives anyone who holds it a copy of your overview, with the video's or episode's details and its narration, without
        the transcript and without your name. It shares the overview, not the video. You choose what to share and who to send it to; we
        don't list shared pages anywhere and ask search engines not to index them. You can stop a link at any time, and a stopped link stays
        stopped.
      </p>
    ),
  },
  {
    id: "assistants",
    heading: "Assistants",
    body: (
      <p>
        Connecting an assistant lets it read your library and what we know about you, and mark overviews and organise them into projects on
        your behalf. You can stop it reading what we know about you in Settings › Personalisation. What the assistant does with what it
        reads is between you and the assistant's provider. You can revoke a connection at any time in Settings › Connections. A question to
        ask next opens the assistant you choose with the question and the overview, and Continue in under an answer opens it with the
        conversation too, sent from your browser; what happens there is between you and its provider too.
      </p>
    ),
  },
  {
    id: "third-parties",
    heading: "YouTube and other third parties",
    body: (
      <>
        <p>
          {service} is not affiliated with YouTube or Google, TikTok, Instagram, Facebook or Meta, Apple, Spotify, any podcast or its host,
          or any provider you bring a key for. Watching a video, following a playlist, reading a page, listening to an episode, playing a
          TikTok and opening an Instagram or Facebook post happen under those sites' own terms. If a site withdraws something, or stops the
          service reading it, the service may stop working for that content, and that is not a failure on our part.
        </p>
        <p>
          Following a playlist and finding a podcast episode on its show's YouTube channel use YouTube API Services. By using them you agree
          to be bound by <a href="https://www.youtube.com/t/terms">YouTube's Terms of Service</a>, and what YouTube receives is covered by{" "}
          <a href="https://policies.google.com/privacy">Google's privacy policy</a>.
        </p>
        <p>
          Apple Podcasts and the Apple logo are trademarks of Apple Inc., registered in the U.S. and other countries and regions. Spotify is
          a trademark of Spotify AB. TikTok is a trademark of ByteDance Ltd. Instagram and Facebook are trademarks of Meta Platforms, Inc.
        </p>
      </>
    ),
  },
  {
    id: "changes-to-the-service",
    heading: "Changes to the service",
    body: (
      <p>
        The service is small and changes often. We may add, change or remove features, change limits, or stop the service altogether. If we
        stop it, we will give account holders notice by email and time to export their library, and we will delete what we hold as the
        privacy policy says.
      </p>
    ),
  },
  {
    id: "liability",
    heading: "Liability",
    body: (
      <>
        <p>
          Nothing in these terms limits liability that can't be limited by law, including for death or personal injury caused by negligence,
          or for fraud.
        </p>
        <p>
          Otherwise, we aren't liable for any loss that comes from relying on an overview, from the service being unavailable or losing
          data, from a provider you brought a key for, or from anything outside our reasonable control. If we are liable to you for anything
          else, our liability is limited to the amount you paid us in the twelve months before the claim, which while nothing is charged is
          nothing.
        </p>
        <p>
          The service is for personal use. If you use it for business, you accept it on the same terms, and we aren't liable for loss of
          profit, business or goodwill.
        </p>
      </>
    ),
  },
  {
    id: "changes-to-these-terms",
    heading: "Changes to these terms",
    body: (
      <p>
        When these terms change, the date at the top moves. For a change that affects your rights or what you can do with the service, we
        email the address on your account at least fourteen days before it takes effect. Carrying on using the service after that date is
        accepting the new terms; if you don't accept them, delete your account before then.
      </p>
    ),
  },
  {
    id: "law",
    heading: "Governing law",
    body: (
      <p>
        These terms are governed by the law of {governingLaw}, and the courts of {governingLaw} have jurisdiction over any dispute about
        them. If you live elsewhere in the United Kingdom or in the European Union, you keep any protection the law of your own country
        gives you that can't be taken away by agreement.
      </p>
    ),
  },
  {
    id: "contact",
    heading: "Contact",
    body: <p>Write to {contact} about anything in these terms.</p>,
  },
];

export const TermsPage = () => {
  return (
    <LegalPage
      title="Terms of service"
      updatedOn={TERMS_UPDATED_ON}
      intro={
        <p>
          These are the terms you agree to when you create an account with {service}. They are short on purpose, and they mean what they
          say.
        </p>
      }
      sections={sections}
      otherPage={{ label: "Privacy policy", to: Routes.privacy() }}
    />
  );
};
