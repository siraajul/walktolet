const { withAndroidStyles } = require('expo/config-plugins');

const STYLE = 'AppText';

/**
 * Stops Android cutting the last word off Bangla labels.
 *
 * From Android 15 a TextView breaks lines by how wide the ink is, but React
 * Native 0.86 sizes the view by the letters' advances. Bangla letters often
 * overhang theirs, so a label came out a pixel too narrow for its own text and
 * the last word wrapped out of sight: "ভাড়া হবে" was drawn as "ভাড়া".
 *
 * Remove it once React Native measures the same way it draws.
 */
module.exports = function withTextMeasuredAsDrawn(config) {
  return withAndroidStyles(config, (styles) => {
    const { resources } = styles.modResults;
    resources.$ = { ...resources.$, 'xmlns:tools': 'http://schemas.android.com/tools' };
    resources.style = (resources.style ?? []).filter((style) => style.$.name !== STYLE);
    resources.style.push({
      $: { name: STYLE, parent: '@android:style/Widget.Material.TextView' },
      item: [{ $: { name: 'android:useBoundsForWidth', 'tools:targetApi': '35' }, _: 'false' }],
    });

    const theme = resources.style.find((style) => style.$.name === 'AppTheme');
    const name = 'android:textViewStyle';
    theme.item = (theme.item ?? []).filter((item) => item.$.name !== name);
    theme.item.push({ $: { name }, _: `@style/${STYLE}` });
    return styles;
  });
};
