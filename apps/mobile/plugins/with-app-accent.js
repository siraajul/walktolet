const { withAndroidColors, withAndroidColorsNight, withAndroidStyles } = require('expo/config-plugins');

const NAME = 'appAccent';

/**
 * Colours what Android draws itself: the text cursor, selection handles and
 * the buttons on system dialogs. Left alone they come out in stock teal.
 */
module.exports = function withAppAccent(config, { light, dark }) {
  const paint = (value) => (mod) => {
    const { resources } = mod.modResults;
    resources.color = (resources.color ?? []).filter((color) => color.$.name !== NAME);
    resources.color.push({ $: { name: NAME }, _: value });
    return mod;
  };
  config = withAndroidColors(config, paint(light));
  config = withAndroidColorsNight(config, paint(dark));

  return withAndroidStyles(config, (mod) => {
    const theme = mod.modResults.resources.style.find((style) => style.$.name === 'AppTheme');
    theme.item = (theme.item ?? []).filter((item) => item.$.name !== 'colorAccent');
    theme.item.push({ $: { name: 'colorAccent' }, _: `@color/${NAME}` });
    return mod;
  });
};
