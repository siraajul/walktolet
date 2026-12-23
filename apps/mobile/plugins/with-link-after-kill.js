const { withMainActivity } = require('expo/config-plugins');

const MARK = 'setIntent(intent)';

/**
 * Opens the right screen when a link is tapped after Android has closed the
 * app in the background.
 *
 * Android rebuilds the activity with the intent it first had and hands over
 * the tapped link separately, before JavaScript is running to hear it. React
 * Native then reads the old intent, so a shared flat opened the map instead.
 */
module.exports = function withLinkAfterKill(config) {
  return withMainActivity(config, (mod) => {
    const source = mod.modResults.contents;
    if (source.includes(MARK)) return mod;

    const anchor = 'class MainActivity : ReactActivity() {\n';
    if (!source.includes(anchor)) throw new Error('with-link-after-kill: MainActivity has changed shape');
    mod.modResults.contents = source.replace(
      anchor,
      `${anchor}  override fun onNewIntent(intent: android.content.Intent) {
    ${MARK}
    super.onNewIntent(intent)
  }

`
    );
    return mod;
  });
};
