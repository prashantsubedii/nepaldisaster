- Admin stats (/api/stats): a browser sending any cookie with a broken %-escape no longer makes the endpoint crash with a
  500. The cookie reader now keeps such a value as it is instead of throwing.
