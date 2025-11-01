import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import * as SeeMenuCdk from '../lib/see_menu_cdk-stack';

test('Lambda Function Created', () => {
  const app = new cdk.App();
  app.node.setContext('openaiApiKey', 'test-key');

  const stack = new SeeMenuCdk.SeeMenuCdkStack(app, 'TestStack');
  const template = Template.fromStack(stack);

  template.resourceCountIs('AWS::Lambda::Function', 1);
});

test('S3 Bucket Created', () => {
  const app = new cdk.App();
  app.node.setContext('openaiApiKey', 'test-key');

  const stack = new SeeMenuCdk.SeeMenuCdkStack(app, 'TestStack');
  const template = Template.fromStack(stack);

  template.resourceCountIs('AWS::S3::Bucket', 1);
});

test('CloudFront Distribution Created', () => {
  const app = new cdk.App();
  app.node.setContext('openaiApiKey', 'test-key');

  const stack = new SeeMenuCdk.SeeMenuCdkStack(app, 'TestStack');
  const template = Template.fromStack(stack);

  template.resourceCountIs('AWS::CloudFront::Distribution', 1);
});
