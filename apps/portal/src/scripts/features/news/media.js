  const NEWS_IMAGE_MAX_CHARS = 350 * 1024;

  function isNewsLocalImage(value) {
    return typeof value === 'string' && value.length <= NEWS_IMAGE_MAX_CHARS &&
      /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
  }

  function isNewsSampleImage(value) {
    return typeof value === 'string' && Object.prototype.hasOwnProperty.call(photos, value);
  }

  function newsImageSource(value) {
    if (isNewsLocalImage(value)) return value;
    return isNewsSampleImage(value) ? photos[value] : '';
  }

