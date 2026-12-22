- Alerts: everyone who follows a district or river is now told, even when the push service fails for a moment or
  there are too many people for one run. Before, a warning was marked as sent after one attempt, and anyone that
  attempt missed was never told. The next run now tries them again, for up to 3 hours while the level is still up,
  with danger before warning.
- When many people open the site at once, the server asks BIPAD once and shares the answer. Before, every open page
  could start its own request, which could slow BIPAD down in a big flood.
