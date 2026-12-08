module.exports = {
  apps: [{
    name: 'mandrockspalace-reposter',
    cwd: '/root/projects/bots/tg_bots/mandrockspalace',
    script: '/root/projects/bots/ig_to_tg_reposter/deploy/mandrockspalace/start.sh',
    interpreter: '/bin/sh',
    instances: 1,
    watch: false,
    restart_delay: 5000,
    kill_timeout: 90000,
  }],
};
