#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib/core';
import { SeeMenuCdkStack } from '../lib/see_menu_cdk-stack';

const app = new cdk.App();

// Get context variables
const openaiApiKey = app.node.tryGetContext('openaiApiKey');
const domainName = app.node.tryGetContext('domainName');
const certificateArn = app.node.tryGetContext('certificateArn');

new SeeMenuCdkStack(app, 'SeeMenuStack', {
  stackName: 'SeeMenu',
  description: 'SeeMenu Production Infrastructure',

  // Use current AWS CLI configuration
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION
  },

  // Custom props
  openaiApiKey: openaiApiKey,
  domainName: domainName,
  certificateArn: certificateArn,

  tags: {
    Project: 'SeeMenu',
    Environment: 'prod',
    ManagedBy: 'CDK',
  },
});
